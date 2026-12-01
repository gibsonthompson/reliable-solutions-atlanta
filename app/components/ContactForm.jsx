'use client'

import { useState } from 'react'
import BookingCalendar from './BookingCalendar'
import { notify } from './notify'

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
  const [leadId, setLeadId] = useState(null)
  const [leadName, setLeadName] = useState('')

  const serviceOptions = [
    'Basement Waterproofing',
    'Foundation Repair',
    'Crawl Space Repair',
    'Crawl Space Encapsulation',
    'Crawl Space Waterproofing',
    'Concrete Repair',
    'Drainage',
    'Other',
  ]

  const referralOptions = [
    'Google Search',
    'Facebook',
    'Nextdoor',
    'Referral / Word of Mouth',
    'Yard Sign',
    'Drove By',
    'Angi / HomeAdvisor',
    'Other',
  ]

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // Honeypot check: bots fill this hidden field, humans never see it
    if (honeypot) return
    setStatus('submitting')

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, company: honeypot }),
      })

      if (!response.ok) throw new Error('Failed to submit')

      const result = await response.json()
      const id = result.data?.id || null
      setLeadId(id)
      setLeadName(formData.name)

      notify(id, 'new_lead')

      // No id means the submission was held for review (spam filter). Skip the
      // booking step, since there is no request to attach a date to, and show
      // the normal thank-you.
      setStatus(id ? 'booking' : 'complete')
      setFormData({ name: '', email: '', phone: '', address: '', service_type: '', referral_source: '', message: '' })
    } catch (error) {
      setStatus('error')
    }
  }

  if (status === 'booking' || status === 'complete') {
    if (status === 'complete') {
      return (
        <div className="bg-green-500/20 backdrop-blur-sm rounded-xl p-8 text-center">
          <svg className="w-16 h-16 text-green-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-2xl font-bold text-white mb-2">Thank You!</h3>
          <p className="text-white/90 mb-4">We&apos;ve received your request and will contact you shortly.</p>
          <button
            onClick={() => { setStatus('idle'); setLeadId(null) }}
            className="px-6 py-2 bg-white text-[#273373] rounded-lg font-semibold hover:bg-gray-100 transition-colors"
          >
            Submit Another Request
          </button>
        </div>
      )
    }

    return (
      <BookingCalendar
        leadId={leadId}
        leadName={leadName}
        variant="dark"
        onComplete={() => setStatus('complete')}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
          <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800" required />
        </div>
        <div>
          <label htmlFor="phone" className="block text-white mb-1">Phone</label>
          <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800" required />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="email" className="block text-white mb-1">Email</label>
          <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800" required />
        </div>
        <div>
          <label htmlFor="service_type" className="block text-white mb-1">Service type</label>
          <select id="service_type" name="service_type" value={formData.service_type} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800" required>
            <option value="">Select a service</option>
            {serviceOptions.map((service, index) => (
              <option key={index} value={service}>{service}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="address" className="block text-white mb-1">Property Address</label>
        <input type="text" id="address" name="address" value={formData.address} onChange={handleChange} placeholder="Street address of the property" className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800" />
      </div>

      <div>
        <label htmlFor="referral_source" className="block text-white mb-1">How did you hear about us?</label>
        <select id="referral_source" name="referral_source" value={formData.referral_source} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800">
          <option value="">Select one...</option>
          {referralOptions.map((option, index) => (
            <option key={index} value={option}>{option}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="message" className="block text-white mb-1">Message</label>
        <textarea id="message" name="message" rows={5} value={formData.message} onChange={handleChange} className="w-full px-4 py-3 bg-white/80 backdrop-blur-sm rounded-lg border-0 focus:ring-2 focus:ring-[#115997] text-gray-800 resize-none" />
      </div>

      <div className="text-center pt-4">
        <button type="submit" disabled={status === 'submitting'} className="inline-flex items-center gap-2 px-8 py-4 bg-[#115997] text-white rounded-lg font-semibold hover:bg-[#273373] transition-all duration-200 text-lg disabled:opacity-50">
          {status === 'submitting' ? 'Submitting...' : 'Submit Request'}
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