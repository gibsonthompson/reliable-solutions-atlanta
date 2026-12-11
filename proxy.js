import { NextResponse } from 'next/server'
import { REMOVED_SLUGS } from './lib/retiredBlogPosts'
import { readSession, can } from './lib/session'

// Retired blog posts with no close match answer 410 Gone (not 404), which tells
// Google the page was removed on purpose so it drops it from the index sooner.
const REMOVED = new Set(REMOVED_SLUGS)

const GONE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Page Removed | Reliable Solutions Atlanta</title>
<style>
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f6f8;color:#1f2937;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
  .card{background:#fff;border-radius:16px;padding:40px 32px;max-width:520px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.06)}
  h1{color:#273373;font-size:26px;margin:0 0 12px;text-wrap:balance}
  p{color:#4b5563;line-height:1.6;margin:0 0 24px;text-wrap:pretty}
  .row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
  a{display:inline-block;padding:12px 20px;border-radius:10px;font-weight:600;text-decoration:none}
  .primary{background:#115997;color:#fff}.secondary{background:#eef2f7;color:#115997}
</style>
</head>
<body>
<div class="card">
<h1>This Article Has Been Removed</h1>
<p>We cleaned up our blog and this page is no longer available. Our guides on basement waterproofing, foundation repair, crawl spaces and drainage are still here, or call us at 770-895-2039 for a free inspection.</p>
<div class="row"><a class="primary" href="/blog">Browse Our Guides</a><a class="secondary" href="tel:770-895-2039">Call 770-895-2039</a></div>
</div>
</body>
</html>`

// ---------- API access ----------
// Every API route that reads or changes business data needs a signed login
// session (set at sign-in). Public routes are only the ones the website and
// the login screens themselves use.
const PUBLIC_API = [
  { path: '/api/admin/auth' },                       // sign in / sign out / session check (route handles each)
  { path: '/api/contact', methods: ['POST'] },       // website forms
  { path: '/api/contact/notify' },                   // website form follow-up
  { path: '/api/track' },                            // site analytics
  { path: '/api/revalidate' },                       // blog publisher (has its own secret)
  { prefix: '/api/cron/' },                          // Vercel cron (has its own secret)
  { prefix: '/api/webhooks/' },                      // Thumbtack and other lead sources (each checks its own key)
  { path: '/api/time/auth', methods: ['POST'] },     // crew sign in
  { path: '/api/time/signup' },
  { path: '/api/time/reset-password' },              // protected by a signed reset token
]

// Extra permission needed on top of being signed in (admins always pass).
const PERMISSION_RULES = [
  { path: '/api/admin/users', notMethods: ['GET'], perm: 'users' },
  { path: '/api/admin/sms', perm: 'messaging' },
  { path: '/api/admin/inbox/send', perm: 'messaging' },
  { path: '/api/admin/messaging/broadcasts', methods: ['POST'], perm: 'messaging' },
  { path: '/api/admin/reviews/send', perm: 'messaging' },
  { path: '/api/admin/text-queue', methods: ['POST'], perm: 'messaging' },
  { path: '/api/admin/timesheets/approve', perm: 'timesheets' },
  { path: '/api/admin/timesheets/export', perm: 'timesheets' },
]

const matches = (rule, path, method) => {
  const hit = rule.prefix ? path.startsWith(rule.prefix) : path === rule.path
  if (!hit) return false
  if (rule.methods && !rule.methods.includes(method)) return false
  if (rule.notMethods && rule.notMethods.includes(method)) return false
  return true
}

const deny = (status, error) => NextResponse.json({ error }, { status })

async function guardApi(request) {
  const path = request.nextUrl.pathname.replace(/\/$/, '')
  const method = request.method

  // Never trust an identity header sent by the browser.
  const headers = new Headers(request.headers)
  headers.delete('x-admin-user-id')
  headers.delete('x-session-role')
  headers.delete('x-session-perms')

  if (method === 'OPTIONS' || PUBLIC_API.some(r => matches(r, path, method))) {
    return NextResponse.next({ request: { headers } })
  }

  const session = await readSession(request)
  if (!session) return deny(401, 'Please sign in again')

  const rule = PERMISSION_RULES.find(r => matches(r, path, method))
  if (rule && !can(session, rule.perm)) return deny(403, 'You do not have access to this')

  // Crew time clock: people can only read or change their own records.
  if (path.startsWith('/api/time/') && session.role !== 'admin') {
    let target = request.nextUrl.searchParams.get('user_id')
    if (!target && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      try { const body = await request.clone().json(); target = body?.user_id || null } catch {}
    }
    if (target && target !== session.uid) return deny(403, 'You can only see your own time')
  }

  headers.set('x-admin-user-id', session.uid)
  headers.set('x-session-role', session.role || '')
  headers.set('x-session-perms', Object.keys(session.perms || {}).join(','))
  return NextResponse.next({ request: { headers } })
}

export async function proxy(request) {
  const path = request.nextUrl.pathname
  if (path.startsWith('/api/')) return guardApi(request)

  const slug = path.replace(/^\/blog\//, '').replace(/\/$/, '')
  if (REMOVED.has(slug)) {
    return new NextResponse(GONE_HTML, {
      status: 410,
      headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
    })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/blog/:slug*', '/api/:path*'],
}
