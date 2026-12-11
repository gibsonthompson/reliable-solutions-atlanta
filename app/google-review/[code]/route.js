import { createClient } from '@supabase/supabase-js'
import { after } from 'next/server'
import { DEFAULT_REVIEW_LINK } from '../../../lib/reviews'
import { SITE, REVIEW_PATH, isLinkCode, isPreviewBot, TOO_SOON_MS } from '../../../lib/review-tracking'

export const dynamic = 'force-dynamic'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// The link in every review text: https://www.waterhelpme.com/google-review/{code}
//
//   GET   a person: a tiny page that reports the open (POST below), then goes
//         straight to the Google review form. A link preview or scanner: the
//         same page's title and picture for the preview, nothing counted.
//   POST  sent by that page's script, only from a real browser. This is the
//         open that shows on the Reviews page.
//
// The Google link is read fresh each time, so changing it on the Reviews page
// also fixes links in texts that already went out.

async function reviewLink() {
  const { data } = await supabase.from('rsa_review_settings').select('review_link').eq('id', 1).maybeSingle()
  const link = data?.review_link || DEFAULT_REVIEW_LINK
  return /^https:\/\/\S+$/i.test(link) ? link : DEFAULT_REVIEW_LINK
}

async function findRequest(code) {
  if (!isLinkCode(code)) return null
  const { data } = await supabase.from('rsa_review_requests')
    .select('id, contact_id, created_at, opened_at, previewed_at, open_count')
    .eq('link_code', code).maybeSingle()
  return data || null
}

const esc = (s) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))

function page(code, target, forPerson) {
  const title = 'Leave A Google Review For Reliable Solutions Atlanta'
  const desc = 'Thank you for choosing Reliable Solutions Atlanta. It takes about a minute.'
  // JSON.stringify plus escaping "<" keeps the link safe inside the script tag.
  const js = forPerson ? `<script>
(function(){
  var u=${JSON.stringify(REVIEW_PATH + code).replace(/</g, '\\u003c')};
  try{ if(navigator.sendBeacon){ navigator.sendBeacon(u); } else { fetch(u,{method:'POST',keepalive:true}); } }catch(e){}
  setTimeout(function(){ location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')}); }, 150);
})();
</script>` : ''
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:site_name" content="Reliable Solutions Atlanta">
<meta property="og:image" content="${SITE}/images/google-logo.png">
<meta property="og:image:width" content="500">
<meta property="og:image:height" content="500">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
${forPerson ? `<noscript><meta http-equiv="refresh" content="1;url=${esc(target)}"></noscript>` : ''}
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F5F6F8;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1f2937}
  .card{background:#fff;border-radius:20px;padding:28px 24px;max-width:340px;margin:16px;text-align:center;box-shadow:0 4px 24px rgba(17,89,151,.08)}
  h1{font-size:18px;margin:0 0 6px}
  p{font-size:14px;color:#6b7280;margin:0 0 18px}
  a{display:block;background:#115997;color:#fff;text-decoration:none;font-weight:600;padding:13px 16px;border-radius:12px}
</style>
${js}
</head><body>
<div class="card">
  <h1>Opening Google Reviews...</h1>
  <p>Thank you for choosing Reliable Solutions Atlanta!</p>
  <a href="${esc(target)}">Tap Here If It Does Not Open</a>
</div>
</body></html>`
}

const HTML_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
}

export async function GET(request, ctx) {
  const { code } = await ctx.params
  const ua = request.headers.get('user-agent') || ''
  const bot = isPreviewBot(ua)
  const [target, req] = await Promise.all([reviewLink(), findRequest(code)])

  if (req) {
    after(async () => {
      try {
        await supabase.from('rsa_link_clicks').insert([{ code, request_id: req.id, kind: bot ? 'preview' : 'visit', user_agent: ua.slice(0, 400) }])
        if (bot && !req.previewed_at) await supabase.from('rsa_review_requests').update({ previewed_at: new Date().toISOString() }).eq('id', req.id)
      } catch (e) { console.error('review link log', e) }
    })
  }
  return new Response(page(code, target, !bot), { status: 200, headers: HTML_HEADERS })
}

// Preview fetchers often ask with HEAD first. Answer, count nothing.
export async function HEAD() {
  return new Response(null, { status: 200, headers: HTML_HEADERS })
}

export async function POST(request, ctx) {
  const { code } = await ctx.params
  const ua = request.headers.get('user-agent') || ''
  const req = await findRequest(code)
  if (!req || isPreviewBot(ua)) return new Response(null, { status: 204 })

  const now = new Date()
  const early = now - new Date(req.created_at) < TOO_SOON_MS
  await supabase.from('rsa_link_clicks').insert([{ code, request_id: req.id, kind: early ? 'early' : 'open', user_agent: ua.slice(0, 400) }])
  if (early) return new Response(null, { status: 204 })

  const first = !req.opened_at
  await supabase.from('rsa_review_requests').update({
    opened_at: req.opened_at || now.toISOString(),
    last_opened_at: now.toISOString(),
    open_count: (req.open_count || 0) + 1,
  }).eq('id', req.id)

  if (first) {
    // A reminder is pointless now; the processor would skip it anyway.
    await supabase.from('rsa_text_queue').update({ status: 'skipped', error: 'They opened the review link' })
      .eq('review_request_id', req.id).eq('status', 'scheduled')
    if (req.contact_id) await supabase.from('rsa_activity_log').insert([{ contact_id: req.contact_id, action: 'review_link_opened' }])
  }
  return new Response(null, { status: 204 })
}
