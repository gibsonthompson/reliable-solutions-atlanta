import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Public endpoint the website sends analytics events to.
// It only accepts known event names, caps batch and field sizes,
// and never stores IP addresses (only the city Vercel derives from it).

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const EVENTS = new Set([
  'page_view', 'page_exit', 'scroll',
  'call_click', 'text_click', 'email_click', 'outbound_click', 'cta_click',
  'estimate_open', 'estimate_close', 'popup_shown', 'promo_bar_shown', 'promo_bar_closed',
  'form_start', 'form_error', 'lead',
])
const MAX_BODY = 32 * 1024
const MAX_EVENTS = 25
const BOT_UA = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit/i

const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null)
const header = (req, k) => {
  const v = req.headers.get(k)
  if (!v) return null
  try { return decodeURIComponent(v).slice(0, 80) } catch { return v.slice(0, 80) }
}

function cleanProps(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const out = {}
  for (const [k, v] of Object.entries(x).slice(0, 12)) {
    if (typeof v === 'string') out[k.slice(0, 30)] = v.slice(0, 200)
    else if (typeof v === 'number' && isFinite(v)) out[k.slice(0, 30)] = v
    else if (typeof v === 'boolean') out[k.slice(0, 30)] = v
  }
  return Object.keys(out).length ? out : null
}

export async function POST(request) {
  try {
    if (BOT_UA.test(request.headers.get('user-agent') || '')) return new NextResponse(null, { status: 204 })

    // Only accept events sent from the site itself.
    const origin = request.headers.get('origin') || request.headers.get('referer') || ''
    if (origin) {
      let host = ''
      try { host = new URL(origin).hostname } catch {}
      const self = (request.headers.get('host') || '').split(':')[0]
      if (host && host !== self && !/(^|\.)waterhelpme\.com$/.test(host) && !host.endsWith('.vercel.app')) {
        return new NextResponse(null, { status: 204 })
      }
    }

    const text = await request.text()
    if (!text || text.length > MAX_BODY) return new NextResponse(null, { status: 204 })
    let body
    try { body = JSON.parse(text) } catch { return new NextResponse(null, { status: 204 }) }

    const vid = str(body?.v, 64)
    const sid = str(body?.s, 64)
    if (!vid || !sid || !Array.isArray(body?.e)) return new NextResponse(null, { status: 204 })

    const a = body.a || {}
    const d = body.d || {}
    const geo = {
      city: header(request, 'x-vercel-ip-city'),
      region: header(request, 'x-vercel-ip-country-region'),
      country: header(request, 'x-vercel-ip-country'),
    }

    const rows = body.e.slice(0, MAX_EVENTS)
      .filter(ev => ev && EVENTS.has(ev.n))
      .map(ev => ({
        event: ev.n,
        visitor_id: vid,
        session_id: sid,
        path: str(ev.p, 200),
        label: str(ev.l, 120),
        zone: str(ev.z, 60),
        target: str(ev.t, 300),
        value: typeof ev.v === 'number' && isFinite(ev.v) ? Math.max(-1e6, Math.min(1e6, ev.v)) : null,
        props: cleanProps(ev.x),
        source: str(a.source, 80),
        medium: str(a.medium, 40),
        campaign: str(a.campaign, 80),
        referrer: str(a.referrer, 300),
        landing_page: str(a.landing, 200),
        device: str(d.device, 20),
        browser: str(d.browser, 30),
        os: str(d.os, 30),
        ...geo,
      }))

    if (rows.length) {
      const { error } = await supabase.from('rsa_site_events').insert(rows)
      if (error) console.error('track insert error:', error.message)
    }
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    console.error('track error:', err)
    return new NextResponse(null, { status: 204 })
  }
}
