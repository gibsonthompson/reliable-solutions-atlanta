'use client'

import { useState, useRef } from 'react'
import { track, getAttribution } from '../../lib/track'
import { notify } from './notify'
import ThemedSelect from '../admin/components/ThemedSelect'

const DEFAULT_SERVICES = [
  'Basement Waterproofing',
  'Crawl Space Encapsulation',
  'Crawl Space Repair',
  'Crawl Space Waterproofing',
  'Concrete Repair',
  'Crack Injection',
  'Drainage',
  'Foundation Repair',
  'Mold Remediation',
]

const REFERRAL_OPTIONS = [
  'Google Search',
  'Facebook',
  'Instagram',
  'Nextdoor',
  'Thumbtack',
  'Yelp',
  'Referral / Word Of Mouth',
  'Yard Sign Or Truck',
  'Angi / HomeAdvisor',
  'Other',
]

// "Other" plus what they typed, e.g. "Other: Church bulletin".
export function referralValue(choice, typed) {
  const t = String(typed || '').trim()
  return choice === 'Other' && t ? `Other: ${t}` : choice
}

const inputCls = 'w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#84d2f2] focus:border-[#2692cc] outline-none transition-all bg-white'
const selectBtnCls = 'px-4 py-3 border border-gray-200 rounded-lg bg-white text-base'

// compact: the short version used in the pop-up (no address question).
// defaultService: preselects the service (e.g. the service page the visitor is on).
// note: extra context saved with the lead (e.g. "Asked about GreenSky financing").
// trackLabel / trackMode: how this form shows up in Site Analytics.
export default function HomeQuoteForm({ services, compact = false, defaultService = '', note = '', submitLabel, onSubmitted, trackLabel, trackMode, trackSource }) {
  const formLabel = trackLabel || (compact ? 'Pop-up Form' : 'Home Page Form')
  const started = useRef(false)
  const openedAt = useRef(Date.now()) // spam check: bots send the form instantly
  const onFormFocus = () => {
    if (started.current) return
    started.current = true
    track('form_start', { label: formLabel, props: trackMode ? { mode: trackMode } : undefined })
  }
  // Page-provided services first, then any form-only services they don't list.
  const given = services && services.length ? services.map(s => s.name || s) : []
  const serviceNames = given.length ? [...given, ...DEFAULT_SERVICES.filter(n => !given.includes(n))] : DEFAULT_SERVICES
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    service_type: serviceNames.includes(defaultService) ? defaultService : '',
    referral_source: '',
  })
  const [honeypot, setHoneypot] = useState('')
  const [status, setStatus] = useState('idle')
  const [phoneError, setPhoneError] = useState('')
  const [serviceError, setServiceError] = useState('')
  const [otherSource, setOtherSource] = useState('')

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (name === 'phone') setPhoneError('')
  }

  const validatePhone = (phone) => {
    const digits = phone.replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')
    if (digits.length !== 10) return false
    // Reject obvious fakes: all same digit, sequential
    if (/^(\d)\1{9}$/.test(digits)) return false
    if (digits === '1234567890' || digits === '0987654321') return false
    return true
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Honeypot check: bots fill this hidden field, humans don't see it
    if (honeypot) return

    if (!validatePhone(formData.phone)) {
      setPhoneError('Please enter a valid 10-digit phone number.')
      track('form_error', { label: formLabel, props: { field: 'phone' } })
      return
    }
    if (!formData.service_type) {
      setServiceError('Please pick what you need help with.')
      track('form_error', { label: formLabel, props: { field: 'service' } })
      return
    }

    setStatus('submitting')

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, referral_source: referralValue(formData.referral_source, otherSource), message: note || undefined, company: honeypot, attribution: { ...getAttribution(), form: formLabel, ...(trackSource ? { opened_by: trackSource } : {}) }, elapsed_ms: Date.now() - openedAt.current }),
      })

      if (!response.ok) throw new Error('Failed to submit')

      const result = await response.json()
      const id = result.data?.id || null

      // Fire Meta Pixel Lead event
      if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
        window.fbq('track', 'Lead', {
          content_name: formData.service_type || 'General Inquiry',
          content_category: 'Free Estimate',
        })
      }

      notify(id, 'new_lead')
      track('lead', { label: formLabel, target: formData.service_type, props: { mode: trackMode || 'form', service: formData.service_type || '' } })

      // Lets the site stop showing estimate prompts to someone who already asked.
      try { localStorage.setItem('rsa_lead_submitted', String(Date.now())) } catch {}
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('rsa-lead-submitted'))

      setStatus('complete')
      setFormData({ name: '', email: '', phone: '', address: '', service_type: '', referral_source: '' })
      setOtherSource('')
      setOtherSource('')
      onSubmitted?.()
    } catch (error) {
      track('form_error', { label: formLabel, props: { field: 'server' } })
      setStatus('error')
    }
  }

  if (status === 'complete') {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-[#273373] mb-2">Thank You!</h3>
        <p className="text-gray-600 mb-5">We got your request and will reach out shortly to set up your free estimate.</p>
        <a href="tel:770-895-2039" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-[#115997] bg-[#84d2f2]/30 hover:bg-[#84d2f2]/50 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
          Need Help Now? Call 770-895-2039
        </a>
        <div>
          <button onClick={() => setStatus('idle')} className="mt-4 text-sm text-gray-500 hover:text-[#115997] hover:underline">
            Submit another request
          </button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} onFocus={onFormFocus} className={compact ? 'space-y-3.5' : 'space-y-5'}>
      {status === 'error' && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
          Something went wrong. Please try again or call 770-895-2039.
        </div>
      )}

      {/* Honeypot: hidden from humans, bots auto-fill it */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>Company</label>
        <input type="text" name="company" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">What do you need help with?</label>
        <ThemedSelect
          value={formData.service_type}
          onChange={(v) => { setFormData(prev => ({ ...prev, service_type: v })); setServiceError('') }}
          options={serviceNames.map(n => ({ value: n, label: n }))}
          placeholder="Select a service..."
          buttonClassName={selectBtnCls + (serviceError ? ' !border-red-400' : '')}
        />
        {serviceError && <p className="text-red-500 text-xs mt-1">{serviceError}</p>}
      </div>
      <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : 'space-y-5'}>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
          <input type="text" name="name" autoComplete="name" value={formData.name} onChange={handleChange} className={inputCls} style={{ fontSize: '16px' }} placeholder="Your name" required />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone</label>
          <input type="tel" name="phone" autoComplete="tel" inputMode="tel" value={formData.phone} onChange={handleChange} className={inputCls + (phoneError ? ' !border-red-400' : '')} style={{ fontSize: '16px' }} placeholder="(770) 000-0000" required />
          {phoneError && <p className="text-red-500 text-xs mt-1">{phoneError}</p>}
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
        <input type="email" name="email" autoComplete="email" inputMode="email" value={formData.email} onChange={handleChange} className={inputCls} style={{ fontSize: '16px' }} placeholder="your@email.com" required />
      </div>
      {!compact && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Property Address</label>
          <input type="text" name="address" autoComplete="street-address" value={formData.address} onChange={handleChange} className={inputCls} style={{ fontSize: '16px' }} placeholder="Street address of the property" />
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">How did you hear about us?</label>
        <ThemedSelect
          value={formData.referral_source}
          onChange={(v) => setFormData(prev => ({ ...prev, referral_source: v }))}
          options={REFERRAL_OPTIONS.map(o => ({ value: o, label: o }))}
          placeholder="Select one..."
          buttonClassName={selectBtnCls}
        />
        {formData.referral_source === 'Other' && (
          <input type="text" value={otherSource} onChange={(e) => setOtherSource(e.target.value)} autoFocus maxLength={120} className={inputCls + ' mt-2'} style={{ fontSize: '16px' }} placeholder="Where did you hear about us?" />
        )}
      </div>
      <button type="submit" disabled={status === 'submitting'} className="w-full py-4 rounded-lg font-bold text-lg text-white bg-[#115997] hover:bg-[#273373] shadow-lg shadow-[#115997]/25 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]">
        {status === 'submitting' ? 'Sending...' : (submitLabel || 'Get My Free Estimate')}
        {status !== 'submitting' && (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        )}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-xs text-gray-500 text-center">
        <svg className="w-3.5 h-3.5 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
        Free and no obligation. We never share your info.
      </p>
    </form>
  )
}
