'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { usePathname } from 'next/navigation'
import HomeQuoteForm from './HomeQuoteForm'
import { track, recentClickLabel } from '../../lib/track'

const PHONE = '770-895-2039'

// Which service to preselect based on the page the visitor is reading.
const SERVICE_BY_PATH = [
  ['/basement-waterproofing', 'Basement Waterproofing'],
  ['/crawl-space-encapsulation', 'Crawl Space Encapsulation'],
  ['/crawl-space-repair', 'Crawl Space Repair'],
  ['/crawl-space-waterproofing', 'Crawl Space Waterproofing'],
  ['/concrete-repair', 'Concrete Repair'],
  ['/drainage', 'Drainage'],
  ['/foundation-repair', 'Foundation Repair'],
]

// Current offer. It turns itself off at the deadline (midnight Atlanta time),
// and every spot (exit pop-up, phone banner, desktop card) falls back to the
// plain free estimate. Set enabled to false to end it early.
const PROMO_ENDS = Date.parse('2027-01-01T00:00:00-05:00')
const PROMO = {
  enabled: Date.now() < PROMO_ENDS,
  amount: '$500 Off',
  deadline: 'Schedule Before January 1st',
  title: 'Waterproofing & Basement Leak Repair',
  pitch: 'Recent storms have basements across Metro Atlanta leaking. Book a free estimate now and get $500 off your waterproofing job when it is scheduled before January 1st.',
  fine: 'Valid on waterproofing jobs booked from a free estimate and scheduled before January 1, 2027. Mention this offer when we call. One per home.',
  leadNote: 'Claimed the $500 Off Waterproofing offer',
}

const EXIT_KEY = 'rsa_exit_popup_seen'
const PROMO_BAR_KEY = 'rsa_promo_bar_closed'
const LEAD_KEY = 'rsa_lead_submitted'
const EXIT_COOLDOWN = 7 * 24 * 60 * 60 * 1000
const LEAD_QUIET = 30 * 24 * 60 * 60 * 1000

const readStore = (k) => { try { return Number(localStorage.getItem(k)) || 0 } catch { return 0 } }
const writeStore = (k) => { try { localStorage.setItem(k, String(Date.now())) } catch {} }

const PhoneIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
)
const ClipboardIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
)
const Stars = () => (
  <span className="inline-flex gap-0.5">{[0, 1, 2, 3, 4].map(i => <svg key={i} className="w-3.5 h-3.5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>)}</span>
)

// Opens the estimate window from anywhere: window.dispatchEvent(new CustomEvent('rsa-open-estimate', { detail: { financing: true } }))
export function openEstimate(detail = {}) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rsa-open-estimate', { detail }))
}

export default function SiteConversion() {
  const pathname = usePathname() || '/'
  const hidden = pathname.startsWith('/admin') || pathname.startsWith('/time')
  const onContactPage = pathname.startsWith('/contact')

  const [modal, setModal] = useState(null) // null | { mode: 'estimate' | 'exit', financing: bool }
  const [scrolled, setScrolled] = useState(false)
  const [typing, setTyping] = useState(false)
  const [leadSent, setLeadSent] = useState(false)
  const [promoBar, setPromoBar] = useState(false)

  const pageService = (SERVICE_BY_PATH.find(([p]) => pathname.startsWith(p)) || [])[1] || ''

  const open = useCallback((detail = {}) => setModal({ mode: detail.mode || 'estimate', financing: !!detail.financing, source: detail.source }), [])
  const openPromo = useCallback(() => setModal({ mode: PROMO.enabled ? 'promo' : 'estimate', financing: false }), [])

  // Analytics: what opened the estimate window, and whether it was closed without a request.
  const modalOpenRef = useRef(null)
  const [openedBy, setOpenedBy] = useState(null)
  useEffect(() => {
    if (modal && !modalOpenRef.current) {
      const label = modal.source || recentClickLabel() || 'Other'
      modalOpenRef.current = { label, mode: modal.mode }
      setOpenedBy(label)
      track('estimate_open', { label, props: { mode: modal.mode, financing: !!modal.financing } })
      if (modal.source === 'Exit Intent') track('popup_shown', { label: 'Exit Intent', props: { mode: modal.mode } })
    } else if (!modal && modalOpenRef.current) {
      const info = modalOpenRef.current
      modalOpenRef.current = null
      const sent = Date.now() - readStore(LEAD_KEY) < 10 * 60 * 1000
      if (!sent) track('estimate_close', { label: info.label, props: { mode: info.mode } })
    }
  }, [modal])

  useEffect(() => {
    if (hidden) return
    setLeadSent(Date.now() - readStore(LEAD_KEY) < LEAD_QUIET)

    const onScroll = () => setScrolled(window.scrollY > 320)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    const onOpen = (e) => open(e.detail || {})
    window.addEventListener('rsa-open-estimate', onOpen)

    const onLead = () => setLeadSent(true)
    window.addEventListener('rsa-lead-submitted', onLead)

    // Hide the sticky bar while someone is typing so it never covers a field.
    const onFocusIn = (e) => { if (e.target.matches?.('input, textarea')) setTyping(true) }
    const onFocusOut = () => setTyping(false)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)

    // Estimate buttons that link to /contact open the quick form right here
    // instead of sending people to another page. Plain "Contact" nav links still navigate.
    const onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const a = e.target.closest?.('a')
      if (!a) return
      const href = a.getAttribute('href') || ''
      if (href.startsWith('tel:')) {
        if (typeof window.fbq === 'function') window.fbq('track', 'Contact', { content_name: 'Phone Call' })
        return
      }
      if (onContactPage) return
      if (!/^\/contact\/?(\?.*)?$/.test(href)) return
      if (a.closest('header, footer, nav, [data-no-estimate-modal]') && !a.hasAttribute('data-open-estimate')) return
      // Runs in the capture phase so it beats Next.js Link navigation.
      e.preventDefault()
      e.stopPropagation()
      open({ financing: /financ/i.test(a.textContent || '') })
    }
    document.addEventListener('click', onClick, true)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('rsa-open-estimate', onOpen)
      window.removeEventListener('rsa-lead-submitted', onLead)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('click', onClick, true)
    }
  }, [hidden, onContactPage, open])

  // Exit intent: desktop only (Google penalizes pop-ups on phones), once a week,
  // never for someone who already sent a request, never on the contact page.
  useEffect(() => {
    if (hidden || onContactPage) return
    if (!window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches) return
    const armedAt = Date.now()
    const onLeave = (e) => {
      if (e.clientY > 0 || e.relatedTarget) return
      if (Date.now() - armedAt < 8000) return
      if (Date.now() - readStore(EXIT_KEY) < EXIT_COOLDOWN) return
      if (Date.now() - readStore(LEAD_KEY) < LEAD_QUIET) return
      writeStore(EXIT_KEY)
      setModal(m => m || { mode: PROMO.enabled ? 'promo' : 'exit', financing: false, source: 'Exit Intent' })
    }
    document.addEventListener('mouseout', onLeave)
    return () => document.removeEventListener('mouseout', onLeave)
  }, [hidden, onContactPage, pathname])

  // Phones have no "about to leave" signal, and Google penalizes full-screen pop-ups
  // there, so phones get a slim offer banner above the sticky bar instead, once the
  // visitor has read a good part of the page (or spent 25 seconds on it).
  useEffect(() => {
    if (hidden || onContactPage || !PROMO.enabled) return
    if (window.matchMedia('(min-width: 768px)').matches) return
    if (Date.now() - readStore(PROMO_BAR_KEY) < EXIT_COOLDOWN) return
    if (Date.now() - readStore(LEAD_KEY) < LEAD_QUIET) return
    let shown = false
    const show = () => { if (!shown) { shown = true; setPromoBar(true); track('promo_bar_shown', { label: 'Phone Offer Banner' }) } }
    const timer = setTimeout(show, 25000)
    const onScroll = () => {
      const depth = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight
      if (depth > 0.45) show()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { clearTimeout(timer); window.removeEventListener('scroll', onScroll) }
  }, [hidden, onContactPage, pathname])

  const closePromoBar = () => { writeStore(PROMO_BAR_KEY); setPromoBar(false); track('promo_bar_closed', { label: 'Phone Offer Banner' }) }

  // Lock page scroll behind the window, close on Escape.
  useEffect(() => {
    if (!modal) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setModal(null) }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey) }
  }, [modal])

  if (hidden) return null

  const isExit = modal?.mode === 'exit'
  const isPromo = modal?.mode === 'promo'
  // The offer is for waterproofing, so preselect a waterproofing service unless the page is already one.
  const promoService = /Waterproofing/.test(pageService) ? pageService : 'Basement Waterproofing'

  return (
    <>
      {/* Room at the bottom of every page so the sticky bar never covers the footer */}
      <div className="h-[76px] md:hidden bg-[#0f1638]" aria-hidden="true" />

      {/* Mobile: sticky call + estimate bar, in the thumb zone */}
      <div
        className={'md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 shadow-[0_-6px_20px_rgba(0,0,0,0.08)] px-3 pt-2.5 transition-transform duration-300 ' + ((scrolled || onContactPage) && !typing && !modal ? 'translate-y-0' : 'translate-y-full')}
        style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
      >
        {promoBar && !leadSent && (
          <div className="mb-2.5 flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 pl-3 pr-1.5 py-1.5 shadow-sm">
            <button data-track="Offer Banner - Tap" onClick={() => { setPromoBar(false); writeStore(PROMO_BAR_KEY); openPromo() }} className="flex-1 min-w-0 text-left">
              <p className="text-[13px] font-extrabold text-[#273373] leading-tight">{PROMO.amount} Waterproofing</p>
              <p className="text-[11px] font-semibold text-[#273373]/80 leading-tight">When scheduled before Jan 1st</p>
            </button>
            <button data-track="Offer Banner - Claim" onClick={() => { setPromoBar(false); writeStore(PROMO_BAR_KEY); openPromo() }} className="px-3 py-2 rounded-lg bg-[#273373] text-white text-xs font-bold flex-shrink-0">Claim</button>
            <button onClick={closePromoBar} className="w-8 h-8 flex items-center justify-center text-[#273373]/60 flex-shrink-0" aria-label="Close offer">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <a href={'tel:' + PHONE} data-track="Sticky Bar - Call Now" className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-[#115997] bg-[#84d2f2]/30 border border-[#84d2f2] active:scale-[0.98] transition-transform">
            <PhoneIcon /> Call Now
          </a>
          {onContactPage ? (
            <a href="#contact-form" data-track="Sticky Bar - Free Estimate" className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-white bg-[#115997] active:scale-[0.98] transition-transform">
              <ClipboardIcon /> Free Estimate
            </a>
          ) : (
            <button data-track="Sticky Bar - Free Estimate" onClick={() => open()} className="flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-white bg-[#115997] active:scale-[0.98] transition-transform">
              <ClipboardIcon /> Free Estimate
            </button>
          )}
        </div>
      </div>

      {/* Desktop: floating estimate card once they scroll past the top */}
      {!onContactPage && !leadSent && (
        <div className={'hidden md:block fixed right-5 bottom-5 z-40 transition-all duration-300 ' + (scrolled && !modal ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none')}>
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 p-3 flex items-center gap-3">
            <div className="pl-1 pr-1">
              {PROMO.enabled
                ? <p className="text-sm font-extrabold text-[#273373] leading-tight"><span className="bg-amber-300 rounded px-1 mr-1">{PROMO.amount}</span>Waterproofing</p>
                : <p className="text-sm font-bold text-[#273373] leading-tight">Free Estimate</p>}
              {PROMO.enabled
                ? <p className="text-xs font-semibold text-gray-500 mt-0.5">Schedule before Jan 1st</p>
                : <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><Stars /> 5.0 on Google</p>}
            </div>
            <a href={'tel:' + PHONE} data-track="Floating Card - Call" className="w-11 h-11 rounded-xl flex items-center justify-center text-[#115997] bg-[#84d2f2]/30 hover:bg-[#84d2f2]/50 transition-colors" aria-label={'Call ' + PHONE}><PhoneIcon /></a>
            <button data-track={PROMO.enabled ? 'Floating Card - Claim Offer' : 'Floating Card - Get Started'} onClick={() => (PROMO.enabled ? openPromo() : open())} className="px-4 h-11 rounded-xl font-bold text-white bg-[#115997] hover:bg-[#273373] transition-colors">{PROMO.enabled ? 'Claim Offer' : 'Get Started'}</button>
          </div>
        </div>
      )}

      {/* Estimate window (also used for exit intent) */}
      {modal && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={() => setModal(null)}>
          <div
            className="relative bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-2xl animate-[estimateUp_0.25s_ease-out]"
            onClick={(e) => e.stopPropagation()}
            data-track-zone="Pop-up"
            role="dialog"
            aria-modal="true"
          >
            {isPromo ? (
              <div className="bg-gradient-to-br from-[#273373] to-[#115997] text-white px-5 sm:px-7 pt-6 pb-5 sm:rounded-t-2xl rounded-t-3xl">
                <button onClick={() => setModal(null)} className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center" aria-label="Close">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
                <p className="text-[11px] font-bold tracking-wide text-amber-300 pr-10">{PROMO.deadline}</p>
                <div className="mt-2 rounded-2xl border-2 border-dashed border-amber-300/80 bg-white/[0.06] px-4 py-4 text-center">
                  <p className="text-5xl sm:text-6xl font-extrabold leading-none text-amber-300 font-display">{PROMO.amount}</p>
                  <p className="text-base sm:text-lg font-bold mt-2 [text-wrap:balance]">{PROMO.title}</p>
                </div>
                <p className="text-white/85 text-sm mt-3 [text-wrap:pretty]">{PROMO.pitch}</p>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <span className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold"><Stars /> 5.0</span>
                  <span className="flex items-center justify-center rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold">BBB A+ Rated</span>
                  <span className="flex items-center justify-center rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold">Financing</span>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-[#273373] to-[#115997] text-white px-5 sm:px-7 pt-6 pb-5 sm:rounded-t-2xl rounded-t-3xl">
                <button onClick={() => setModal(null)} className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center" aria-label="Close">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
                <h2 className="text-2xl sm:text-[26px] font-bold font-display leading-tight pr-10 [text-wrap:balance]">
                  {isExit ? 'Before You Go, Get A Free Estimate' : modal.financing ? 'Free Estimate With Financing Options' : 'Get Your Free Estimate'}
                </h2>
                <p className="text-white/80 text-sm mt-1.5 [text-wrap:pretty]">
                  {isExit
                    ? 'Water problems only get more expensive. Find out exactly what you need and what it costs, with no pressure.'
                    : modal.financing
                      ? 'We will go over GreenSky® plans at your estimate, including No Interest If Paid In Full options.'
                      : 'Tell us what is going on and we will set up a free inspection at your home.'}
                </p>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <span className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold"><Stars /> 5.0</span>
                  <span className="flex items-center justify-center rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold">BBB A+ Rated</span>
                  <span className="flex items-center justify-center rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold">Financing</span>
                </div>
              </div>
            )}
            <div className="px-5 sm:px-7 py-5">
              <HomeQuoteForm
                compact
                defaultService={isPromo ? promoService : pageService}
                note={isPromo ? PROMO.leadNote : modal.financing ? 'Asked about GreenSky financing' : isExit ? 'From the exit pop-up' : ''}
                submitLabel={isPromo ? 'Claim My $500 Off' : undefined}
                trackLabel={isPromo ? 'Pop-up Form - $500 Off' : isExit ? 'Pop-up Form - Exit' : modal.financing ? 'Pop-up Form - Financing' : 'Pop-up Form - Estimate'}
                trackMode={modal.mode}
                trackSource={openedBy}
              />
              {isPromo ? (
                <>
                  <a href={'tel:' + PHONE} data-track="Pop-up - Call To Claim Offer" className="mt-3 flex items-center justify-center gap-2 w-full py-3.5 rounded-lg font-bold text-[#115997] bg-[#84d2f2]/30 border border-[#84d2f2] hover:bg-[#84d2f2]/50 transition-colors">
                    <PhoneIcon /> Or Call {PHONE} To Claim
                  </a>
                  <p className="text-[11px] text-gray-400 text-center mt-3 [text-wrap:pretty]">{PROMO.fine}</p>
                </>
              ) : (
                <a href={'tel:' + PHONE} data-track="Pop-up - Rather Talk Call" className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-[#115997] hover:underline">
                  <PhoneIcon className="w-4 h-4" /> Rather talk? Call {PHONE}, open 24/7
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
