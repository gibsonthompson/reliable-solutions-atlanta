'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track, getContext, flushNow, rememberClick, trackingDisabled } from '../../lib/track'

// Names for outside links, so reports say "Google Reviews" instead of a long URL.
const OUTBOUND_NAMES = [
  [/g\.page\/r\/.+\/review|writereview|search\.google\.com\/local\/writereview/i, 'Google - Write A Review'],
  [/google\.[a-z.]+\/maps|google\.[a-z.]+\/search.*lrd=|maps\.app\.goo\.gl|g\.page|share\.google/i, 'Google Reviews'],
  [/yelp\.com/i, 'Yelp'],
  [/facebook\.com/i, 'Facebook'],
  [/instagram\.com/i, 'Instagram'],
  [/nextdoor\.com/i, 'Nextdoor'],
  [/homeadvisor\.com|angi\.com/i, 'HomeAdvisor'],
  [/greensky/i, 'GreenSky'],
  [/bbb\.org/i, 'BBB'],
]

const clean = (s, n = 60) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n)

// Where on the page a click happened: an explicit data-track-zone, the header,
// footer or menu, or else the heading of the section it sits in.
function zoneOf(el) {
  const z = el.closest('[data-track-zone]')
  if (z) return z.getAttribute('data-track-zone')
  if (el.closest('header')) return 'Header'
  if (el.closest('footer')) return 'Footer'
  if (el.closest('nav')) return 'Menu'
  let node = el
  while (node && node !== document.body) {
    if (node.tagName === 'SECTION' || node.tagName === 'ARTICLE' || node.tagName === 'ASIDE') {
      const h = node.querySelector('h1, h2, h3')
      if (h) return clean(h.textContent, 50)
    }
    node = node.parentElement
  }
  return 'Page'
}

function labelOf(el) {
  const explicit = el.closest('[data-track]')
  if (explicit) return { label: explicit.getAttribute('data-track'), zone: zoneOf(explicit) }
  const zone = zoneOf(el)
  const text = clean(el.getAttribute('aria-label') || el.textContent, 50) || el.tagName.toLowerCase()
  return { label: zone + ' - ' + text, zone }
}

export default function SiteTracker() {
  const pathname = usePathname() || '/'
  const hidden = pathname.startsWith('/admin') || pathname.startsWith('/time')
  const page = useRef({ path: null, start: 0, visibleMs: 0, visibleSince: 0, depth: 0, sent: false })

  // One page view per route, plus engaged time (only while the tab is visible) when it ends.
  useEffect(() => {
    if (hidden || trackingDisabled()) return
    const ctx = getContext()
    const p = page.current
    p.path = pathname
    p.start = Date.now()
    p.visibleMs = 0
    p.visibleSince = document.visibilityState === 'visible' ? Date.now() : 0
    p.depth = 0
    p.sent = false
    track('page_view', {
      path: pathname,
      props: {
        new_visitor: !!ctx?.isNewVisitor,
        title: clean(document.title, 100),
        w: window.innerWidth,
        q: location.search ? location.search.slice(0, 200) : undefined,
      },
    })

    const endPage = () => {
      if (p.sent) return
      p.sent = true
      const ms = p.visibleMs + (p.visibleSince ? Date.now() - p.visibleSince : 0)
      track('page_exit', { path: p.path, value: Math.round(ms / 1000), props: { depth: p.depth } })
    }

    // Scroll milestones: 25, 50, 75, 100 percent of the page read.
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight
      const pct = h <= 0 ? 100 : Math.min(100, ((window.scrollY) / h) * 100)
      for (const mark of [25, 50, 75, 100]) {
        if (pct >= mark - 1 && p.depth < mark) {
          p.depth = mark
          track('scroll', { path: p.path, value: mark })
        }
      }
    }
    const scrollTimer = setTimeout(onScroll, 1500)
    window.addEventListener('scroll', onScroll, { passive: true })

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (p.visibleSince) { p.visibleMs += Date.now() - p.visibleSince; p.visibleSince = 0 }
        flushNow()
      } else if (!p.visibleSince) {
        p.visibleSince = Date.now()
      }
    }
    const onPageHide = () => { endPage(); flushNow() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      endPage()
      clearTimeout(scrollTimer)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [pathname, hidden])

  // Every call, text, email, outside link and button click, with where it was on the page.
  useEffect(() => {
    if (hidden || trackingDisabled()) return
    const onClick = (e) => {
      const el = e.target.closest?.('a, button, [data-track]')
      if (!el || el.closest('[data-track-ignore]')) return
      const href = el.tagName === 'A' ? el.getAttribute('href') || '' : ''
      const { label, zone } = labelOf(el)
      // A <button> with no type counts as "submit" in the DOM, so only treat it as a form submit when it sits in a form.
      const isSubmit = el.tagName === 'BUTTON' && el.type === 'submit' && !!el.form
      if (!isSubmit) rememberClick(label)

      if (href.startsWith('tel:')) return track('call_click', { label, zone, target: href.slice(4) })
      if (href.startsWith('sms:')) return track('text_click', { label, zone, target: href.slice(4) })
      if (href.startsWith('mailto:')) return track('email_click', { label, zone, target: href.slice(7) })
      if (/^https?:\/\//i.test(href)) {
        let host = ''
        try { host = new URL(href).hostname } catch {}
        if (host && host.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) {
          const name = (OUTBOUND_NAMES.find(([re]) => re.test(href)) || [])[1] || host.replace(/^www\./, '')
          return track('outbound_click', { label: name + ' (' + zone + ')', zone, target: href })
        }
      }
      // Buttons and estimate links. Plain page links are already counted as page views.
      const isButton = el.tagName === 'BUTTON' && !isSubmit
      const isEstimateLink = /^\/contact|#contact/.test(href)
      if (el.hasAttribute('data-track') || isEstimateLink || isButton) {
        const aria = (el.getAttribute('aria-label') || '').toLowerCase()
        if (/close|menu|previous|next|dismiss/.test(aria)) return
        track('cta_click', { label, zone, target: href || undefined })
      }
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [hidden])

  return null
}
