'use client'

import { useState, useRef } from 'react'
import { track, getAttribution } from '../../lib/track'
import { notify } from './notify'
import ThemedSelect from '../admin/components/ThemedSelect'
import { referralValue } from './HomeQuoteForm'

const selectBtnCls = 'px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 text-gray-800 text-base'

export default function ContactForm() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    service_type: '',
    referral_source: '',
    message: '',
  })
  const [honeypot, setHoneypot] = useState('')
  const [status, setStatus] = useState('idle')
  const [serviceError, setServiceError] = useState('')
  const [otherService, setOtherService] = useState('')
  const [otherSource, setOtherSource] = useState('')

  const serviceOptions = [
    'Basement Waterproofing',
    'Foundation Repair',
    'Crawl Space Repair',
    'Crawl Space Encapsulation',
    'Crawl Space Waterproofing',
    'Concrete Repair',
    'Crack Injection',
    'Drainage',
    'Mold Remediation',
    'Other',
  ]

  const referralOptions = [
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

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const started = useRef(false)
  const openedAt = useRef(Date.now()) // spam check: bots send the form instantly
  const onFormFocus = () => {
    if (started.current) return
    started.current = true
    track('form_start', { label: 'Contact Page Form' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // Honeypot check: bots fill this hidden field, humans never see it
    if (honeypot) return
    if (!formData.service_type) { setServiceError('Please pick a service.'); track('form_error', { label: 'Contact Page Form', props: { field: 'service' } }); return }
    setStatus('submitting')

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          referral_source: referralValue(formData.referral_source, otherSource),
          // Typed "Other" service goes at the top of their message.
          message: formData.service_type === 'Other' && otherService.trim() ? `Service needed: ${otherService.trim()}${formData.message ? '\n\n' + formData.message : ''}` : formData.message,
          company: honeypot, attribution: { ...getAttribution(), form: 'Contact Page Form' }, elapsed_ms: Date.now() - openedAt.current }),
      })

      if (!response.ok) throw new Error('Failed to submit')

      const result = await response.json()
      const id = result.data?.id || null

      // Meta Pixel Lead event (same as the homepage form)
      if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
        window.fbq('track', 'Lead', { content_name: formData.service_type || 'General Inquiry', content_category: 'Contact Page' })
      }

      notify(id, 'new_lead')
      track('lead', { label: 'Contact Page Form', target: formData.service_type, props: { mode: 'contact', service: formData.service_type || '' } })

      // Lets the site stop showing estimate prompts to someone who already asked.
      try { localStorage.setItem('rsa_lead_submitted', String(Date.now())) } catch {}
      window.dispatchEvent(new Event('rsa-lead-submitted'))

      // Request received. Show the thank-you; the team gets the new lead alert.
      setStatus('complete')
      setFormData({ name: '', email: '', phone: '', address: '', service_type: '', referral_source: '', message: '' })
      setOtherService(''); setOtherSource('')
      setOtherService(''); setOtherSource('')
    } catch (error) {
      track('form_error', { label: 'Contact Page Form', props: { field: 'server' } })
      setStatus('error')
    }
  }

  if (status === 'complete') {
    return (
      <div className="bg-green-500/20 backdrop-blur-sm rounded-xl p-8 text-center">
        <svg className="w-16 h-16 text-green-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h3 className="text-2xl font-bold text-white mb-2">Thank You!</h3>
        <p className="text-white/90 mb-4">We&apos;ve received your request and will contact you shortly.</p>
        <button
          onClick={() => setStatus('idle')}
          className="px-6 py-2 bg-white text-[#273373] rounded-lg font-semibold hover:bg-gray-100 transition-colors"
        >
          Submit Another Request
        </button>
      </div>
    )
  }

  return (
    <form id="contact-form" onSubmit={handleSubmit} onFocus={onFormFocus} className="space-y-4 scroll-mt-28">
      {status === 'error' && (
        <div className="bg-red-500/20 backdrop-blur-sm rounded-lg p-4 text-white">
          <p>Something went wrong. Please try again.</p>
        </div>
      )}

      {/* Honeypot: hidden from humans, bots auto-fill it */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="contact-company">Company</label>
        <input
          type="text"
          id="contact-company"
          name="company"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className="block text-white mb-1">Name</label>
          <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base" required />
        </div>
        <div>
          <label htmlFor="phone" className="block text-white mb-1">Phone</label>
          <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base" required />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="email" className="block text-white mb-1">Email</label>
          <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base" required />
        </div>
        <div>
          <label htmlFor="service_type" className="block text-white mb-1">Service type</label>
          <ThemedSelect
            value={formData.service_type}
            onChange={(v) => { setFormData(prev => ({ ...prev, service_type: v })); setServiceError('') }}
            options={serviceOptions.map(o => ({ value: o, label: o }))}
            placeholder="Select a service"
            buttonClassName={selectBtnCls + (serviceError ? ' ring-2 ring-red-400' : '')}
          />
          {formData.service_type === 'Other' && (
            <input type="text" value={otherService} onChange={(e) => setOtherService(e.target.value)} autoFocus maxLength={120} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base mt-2" placeholder="What do you need help with?" />
          )}
          {serviceError && <p className="text-red-200 text-xs mt-1">{serviceError}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="address" className="block text-white mb-1">Property Address</label>
        <input type="text" id="address" name="address" value={formData.address} onChange={handleChange} placeholder="Street address of the property" className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base" />
      </div>

      <div>
        <label htmlFor="referral_source" className="block text-white mb-1">How did you hear about us?</label>
        <ThemedSelect
          value={formData.referral_source}
          onChange={(v) => setFormData(prev => ({ ...prev, referral_source: v }))}
          options={referralOptions.map(o => ({ value: o, label: o }))}
          placeholder="Select one..."
          buttonClassName={selectBtnCls}
        />
        {formData.referral_source === 'Other' && (
          <input type="text" value={otherSource} onChange={(e) => setOtherSource(e.target.value)} autoFocus maxLength={120} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base mt-2" placeholder="Where did you hear about us?" />
        )}
      </div>

      <div>
        <label htmlFor="message" className="block text-white mb-1">Message</label>
        <textarea id="message" name="message" rows={5} value={formData.message} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 text-base resize-none" />
      </div>

      <div className="text-center pt-4">
        <button type="submit" disabled={status === 'submitting'} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 bg-[#115997] text-white rounded-lg font-bold hover:bg-[#273373] shadow-lg shadow-black/20 transition-all duration-200 text-lg disabled:opacity-50">
          {status === 'submitting' ? 'Sending...' : 'Get My Free Estimate'}
          {status !== 'submitting' && (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          )}
        </button>
      </div>
    </form>
  )
}