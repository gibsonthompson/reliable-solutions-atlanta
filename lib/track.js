// Site analytics: first-party, no cookies, no third parties.
// Events are queued and sent in small batches to /api/track.
// Usage from any client component: import { track } from '../../lib/track'
//   track('cta_click', { label: 'Hero - Free Estimate' })

const VID_KEY = 'rsa_vid'
const SESSION_KEY = 'rsa_session'
const SESSION_IDLE = 30 * 60 * 1000 // a new visit starts after 30 minutes of nothing

let queue = []
let timer = null
let ctx = null
let lastClick = { label: null, at: 0 }

const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch {} },
}

const rid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))

export function trackingDisabled() {
  if (typeof window === 'undefined') return true
  if (store.get('rsa_track_debug') === '1') return false
  // Skip the team's own visits (anyone logged into the admin on this browser) and bots.
  if (store.get('rsa_admin_user')) return true
  if (store.get('rsa_track_off') === '1') return true
  if (navigator.webdriver) return true
  return /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|pingdom|gtmetrix/i.test(navigator.userAgent || '')
}

function classify(params, referrer) {
  const utm = (k) => (params.get('utm_' + k) || '').trim().toLowerCase().slice(0, 80) || null
  if (utm('source')) return { source: utm('source'), medium: utm('medium') || 'campaign', campaign: utm('campaign') }
  if (params.get('gclid') || params.get('gbraid') || params.get('wbraid')) return { source: 'google', medium: 'cpc', campaign: null }
  if (params.get('msclkid')) return { source: 'bing', medium: 'cpc', campaign: null }
  let host = ''
  try { host = referrer ? new URL(referrer).hostname.replace(/^www\./, '') : '' } catch {}
  if (params.get('fbclid')) return { source: /instagram/.test(host) ? 'instagram' : 'facebook', medium: 'social', campaign: null }
  // Taps on links inside the Instagram or Facebook app often arrive with no
  // referrer, but the in-app browser says which app it is.
  if (!host) {
    const ua = navigator.userAgent || ''
    if (/Instagram/i.test(ua)) return { source: 'instagram', medium: 'social', campaign: null }
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { source: 'facebook', medium: 'social', campaign: null }
  }
  if (!host || host === location.hostname.replace(/^www\./, '')) return { source: 'direct', medium: 'none', campaign: null }
  const rules = [
    [/(^|\.)google\./, 'google', 'organic'],
    [/(^|\.)bing\.com$/, 'bing', 'organic'],
    [/yahoo\./, 'yahoo', 'organic'],
    [/duckduckgo\.com$/, 'duckduckgo', 'organic'],
    [/(^|\.)facebook\.com$|fb\.me$/, 'facebook', 'social'],
    [/instagram\.com$/, 'instagram', 'social'],
    [/thumbtack\.com$/, 'thumbtack', 'referral'],
    [/youtube\.com$|youtu\.be$/, 'youtube', 'social'],
    [/tiktok\.com$/, 'tiktok', 'social'],
    [/nextdoor\.com$/, 'nextdoor', 'social'],
    [/yelp\.com$/, 'yelp', 'referral'],
    [/homeadvisor\.com$|angi\.com$/, 'homeadvisor', 'referral'],
    [/chatgpt\.com$|openai\.com$/, 'chatgpt', 'ai'],
    [/perplexity\.ai$/, 'perplexity', 'ai'],
    [/claude\.ai$/, 'claude', 'ai'],
    [/gemini\.google/, 'gemini', 'ai'],
  ]
  for (const [re, source, medium] of rules) if (re.test(host)) return { source, medium, campaign: null }
  return { source: host.slice(0, 80), medium: 'referral', campaign: null }
}

function deviceInfo() {
  const ua = navigator.userAgent || ''
  const tablet = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const device = tablet ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop'
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /FBAN|FBAV|Instagram/.test(ua) ? 'Facebook App' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other'
  const os = /iPhone|iPad|iPod/.test(ua) || tablet ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Other'
  return { device, browser, os }
}

// Visitor id lives on this browser; a visit (session) ends after 30 idle minutes
// or when the visitor arrives again from a new ad or campaign link.
export function getContext() {
  if (typeof window === 'undefined') return null
  const now = Date.now()
  let isNew = false
  let vid = store.get(VID_KEY)
  if (!vid) { vid = rid(); store.set(VID_KEY, vid); isNew = true }

  let session = null
  try { session = JSON.parse(store.get(SESSION_KEY) || 'null') } catch {}
  const params = new URLSearchParams(location.search)
  const arrivedFromCampaign = params.get('utm_source') || params.get('gclid') || params.get('fbclid') || params.get('msclkid')
  const externalRef = document.referrer && !document.referrer.includes(location.hostname)

  if (!session || now - session.last > SESSION_IDLE || (!ctx && (arrivedFromCampaign || externalRef))) {
    const attr = classify(params, document.referrer)
    session = {
      id: rid(),
      last: now,
      ...attr,
      referrer: externalRef ? document.referrer.slice(0, 300) : null,
      landing: location.pathname,
      isNewVisitor: isNew,
    }
  }
  session.last = now
  store.set(SESSION_KEY, JSON.stringify(session))
  ctx = { vid, ...session, ...deviceInfo() }
  return ctx
}

// What we attach to a lead so you can see where each request came from.
export function getAttribution() {
  const c = ctx || getContext()
  if (!c) return null
  return { visitor_id: c.vid, session_id: c.id, source: c.source, medium: c.medium, campaign: c.campaign, referrer: c.referrer, landing_page: c.landing, device: c.device }
}

export function rememberClick(label) { lastClick = { label, at: Date.now() } }
export function recentClickLabel(withinMs = 2000) { return Date.now() - lastClick.at < withinMs ? lastClick.label : null }

function flush(useBeacon) {
  if (timer) { clearTimeout(timer); timer = null }
  if (!queue.length || !ctx) return
  const batch = queue.splice(0, 25)
  const body = JSON.stringify({
    v: ctx.vid, s: ctx.id,
    a: { source: ctx.source, medium: ctx.medium, campaign: ctx.campaign, referrer: ctx.referrer, landing: ctx.landing },
    d: { device: ctx.device, browser: ctx.browser, os: ctx.os },
    e: batch,
  })
  try {
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', new Blob([body], { type: 'text/plain' }))
    } else {
      fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {})
    }
  } catch {}
  if (queue.length) flush(useBeacon)
}

export function flushNow() { flush(true) }

export function track(event, { label, zone, target, value, props, path } = {}) {
  if (trackingDisabled()) return
  if (!ctx || Date.now() - (ctx.last || 0) > 60 * 1000) getContext()
  const clip = (s, n) => (s == null ? undefined : String(s).replace(/\s+/g, ' ').trim().slice(0, n))
  queue.push({
    n: event,
    p: path || location.pathname,
    l: clip(label, 120),
    z: clip(zone, 60),
    t: clip(target, 300),
    v: typeof value === 'number' && isFinite(value) ? Math.round(value) : undefined,
    x: props && Object.keys(props).length ? props : undefined,
  })
  const urgent = event === 'call_click' || event === 'lead' || event === 'outbound_click' || event === 'text_click' || event === 'email_click'
  if (urgent || queue.length >= 20) flush(true)
  else if (!timer) timer = setTimeout(() => flush(false), 3000)
}
