'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAdminAuth } from '../layout'
import ThemedSelect from '../components/ThemedSelect'
import { PIPELINE_STAGES, STAGE_BY_KEY, SERVICE_OPTIONS } from '../../../lib/pipeline'

const statuses = [{ value: 'all', label: 'All' }, ...PIPELINE_STAGES.map(s => ({ value: s.key, label: s.label, bg: s.badge }))]

const EMPTY_NEW_CONTACT = { name: '', phone: '', email: '', service_type: '', custom_service: '', initial_status: 'new', address: '', message: '' }

export default function ContactsPage() {
  const { user } = useAdminAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [showHelp, setShowHelp] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [newContact, setNewContact] = useState(EMPTY_NEW_CONTACT)
  const [saving, setSaving] = useState(false)
  const [addError, setAddError] = useState('')
  const [blockedCount, setBlockedCount] = useState(0)

  useEffect(() => { if (user) fetchSubmissions() }, [user])

  // Admins see how many website submissions the spam filter held back (last 30 days, not yet reviewed).
  useEffect(() => {
    if (user?.role !== 'admin') return
    fetch('/api/admin/blocked-submissions?count_only=1', { headers: { 'x-admin-user-id': user.id } })
      .then(r => r.ok ? r.json() : null)
      .then(res => { if (res && typeof res.count === 'number') setBlockedCount(res.count) })
      .catch(() => {})
  }, [user])

  // Auto-open Add modal when arriving with ?new=1 (e.g. from the pipeline page)
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowAdd(true)
      setNewContact(EMPTY_NEW_CONTACT)
      // Clean the URL so refreshing doesn't re-open it
      router.replace('/admin/contacts')
    }
  }, [searchParams, router])

  const fetchSubmissions = async () => {
    try {
      const params = user.role === 'member' ? `?user_id=${user.id}&user_role=member` : ''
      const r = await fetch('/api/contact' + params); const res = await r.json(); if (res.data) setSubmissions(res.data)
    } catch (e) { console.error('Failed to fetch:', e) }
    finally { setLoading(false) }
  }

  const resolveServiceType = () => newContact.service_type === 'Other' ? (newContact.custom_service.trim() || 'Other') : newContact.service_type
  const isAddValid = newContact.name.trim() && newContact.phone.trim() && (newContact.service_type && (newContact.service_type !== 'Other' || newContact.custom_service.trim()))

  const handleAddContact = async () => {
    if (!isAddValid) return
    setSaving(true); setAddError('')
    try {
      const r = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newContact.name.trim(),
          phone: newContact.phone.trim(),
          email: newContact.email.trim() || null,
          service_type: resolveServiceType(),
          address: newContact.address.trim() || null,
          message: newContact.message.trim() || null,
          source: 'admin',
          initial_status: newContact.initial_status,
        })
      })
      const res = await r.json()
      if (!r.ok) { setAddError(res.error || 'Failed to create contact'); return }
      // Navigate to the new contact's detail page
      const newId = res.data?.id
      setShowAdd(false); setNewContact(EMPTY_NEW_CONTACT)
      if (newId) router.push('/admin/contacts/' + newId)
      else fetchSubmissions()
    } catch (e) { setAddError('Failed to create contact') }
    finally { setSaving(false) }
  }

  const filtered = submissions
    .filter(s => {
      if (filter !== 'all' && (s.status || 'new') !== filter) return false
      if (search) { const q = search.toLowerCase(); return s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q) || s.phone?.includes(q) || s.service_type?.toLowerCase().includes(q) }
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at)
      if (sortBy === 'oldest') return new Date(a.created_at) - new Date(b.created_at)
      if (sortBy === 'scheduled') { if (!a.scheduled_date && !b.scheduled_date) return 0; if (!a.scheduled_date) return 1; if (!b.scheduled_date) return -1; return new Date(a.scheduled_date) - new Date(b.scheduled_date) }
      return 0
    })

  const formatPhone = (phone) => { if (!phone) return ''; const c = phone.replace(/\D/g, ''); if (c.length === 10) return '(' + c.slice(0,3) + ') ' + c.slice(3,6) + '-' + c.slice(6); if (c.length === 11 && c[0] === '1') return '(' + c.slice(1,4) + ') ' + c.slice(4,7) + '-' + c.slice(7); return phone }
  const formatDate = (d) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d + 'T00:00:00' : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const formatDateTime = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const getStatusBadge = (status) => STAGE_BY_KEY[status]?.badge || 'bg-gray-100 text-gray-700'
  const getStatusLabel = (status) => STAGE_BY_KEY[status]?.label || status
  const getStatusCount = (status) => status === 'all' ? submissions.length : submissions.filter(s => (s.status || 'new') === status).length
  const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 3600) return Math.floor(s/60) + 'm ago'; if (s < 86400) return Math.floor(s/3600) + 'h ago'; if (s < 604800) return Math.floor(s/86400) + 'd ago'; return formatDate(d) }
  const getUrgencyColor = (contact) => { if (!['new', 'contacting'].includes(contact.status)) return ''; const h = (Date.now() - new Date(contact.created_at)) / 36e5; if (h < 1) return 'border-l-4 border-l-green-400'; if (h < 24) return 'border-l-4 border-l-yellow-400'; return 'border-l-4 border-l-red-400' }

  const SOURCE_NAMES = { google: 'Google', bing: 'Bing', facebook: 'Facebook', instagram: 'Instagram', nextdoor: 'Nextdoor', yelp: 'Yelp', chatgpt: 'ChatGPT', gbp: 'Google Profile', direct: 'Direct', homeadvisor: 'HomeAdvisor' }
  const sourcePill = (c) => {
    if (c.attribution?.source) return { label: SOURCE_NAMES[c.attribution.source] || c.attribution.source, cls: 'bg-emerald-50 text-emerald-700' }
    if (c.source === 'admin') return { label: 'Added By Team', cls: 'bg-gray-100 text-gray-600' }
    if (c.source === 'meta_ads' || c.source === 'facebook') return { label: 'Meta Ads', cls: 'bg-indigo-50 text-indigo-700' }
    if (!c.source || c.source === 'website') return { label: 'Website', cls: 'bg-sky-50 text-sky-700' }
    return { label: c.source.replace(/_/g, ' ').replace(/\b\w/g, x => x.toUpperCase()), cls: 'bg-gray-100 text-gray-600' }
  }
  const ageTone = (contact) => {
    if (!['new', 'contacting'].includes(contact.status || 'new')) return null
    const h = (Date.now() - new Date(contact.created_at)) / 36e5
    if (h < 1) return { cls: 'bg-green-50 text-green-700', label: 'Fresh' }
    if (h < 24) return { cls: 'bg-amber-50 text-amber-700', label: 'Call Today' }
    return { cls: 'bg-red-50 text-red-700', label: 'Overdue' }
  }
  const textHref = (c) => `/admin/messaging?to=${encodeURIComponent((c.phone || '').replace(/\D/g, ''))}&name=${encodeURIComponent(c.name || '')}`
  const hasPhone = (c) => (c.phone || '').replace(/\D/g, '').length >= 10 && !/^0+$/.test((c.phone || '').replace(/\D/g, ''))

  const TILES = [
    { key: 'new', label: 'New', sub: 'Call these first', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9', tint: 'from-blue-500 to-[#115997]' },
    { key: 'contacting', label: 'Contacting', sub: 'Still reaching them', icon: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z', tint: 'from-sky-400 to-sky-600' },
    { key: 'estimate_sent', label: 'Estimates Out', sub: 'Waiting on the customer', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z', tint: 'from-indigo-400 to-indigo-600' },
    { key: 'awaiting_payment', label: 'Awaiting Pay', sub: 'Invoices out', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z', tint: 'from-amber-400 to-amber-600' },
  ]

  const PhoneIcon = ({ className = 'w-4 h-4' }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
  const TextIcon = ({ className = 'w-4 h-4' }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z" /></svg>

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="px-4 py-5 sm:py-8 pb-24">
      <div className="flex items-center justify-between gap-3 mb-5 animate-[fadeUp_0.3s_ease-out]">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">{user?.role === 'member' ? 'My Requests' : 'Requests'}</h2>
          <p className="text-gray-400 text-sm mt-0.5">{submissions.length} total</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setShowHelp(true)} aria-label="Help" className="w-10 h-10 flex items-center justify-center text-gray-400 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 hover:text-gray-600 transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.065 2.05-1.37 2.772-1.153.508.153.942.535 1.025 1.059.108.685-.378 1.232-.816 1.627-.39.354-.816.659-.816 1.267V13m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></button>
          {user?.role === 'admin' && <Link href="/admin/contacts/blocked" className="h-10 px-3 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all flex items-center gap-1.5">Blocked{blockedCount > 0 && <span className="min-w-[20px] h-5 px-1 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[11px] font-bold tabular-nums">{blockedCount}</span>}</Link>}
          <button onClick={() => { setNewContact(EMPTY_NEW_CONTACT); setAddError(''); setShowAdd(true) }} className="h-10 px-4 text-sm font-semibold text-white bg-[#115997] rounded-xl hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20 transition-all flex items-center gap-1.5"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg><span className="hidden sm:inline">Add Request</span><span className="sm:hidden">Add</span></button>
        </div>
      </div>

      {/* Stage tiles: tap one to filter the list */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5 animate-[fadeUp_0.35s_ease-out]">
        {TILES.map(tile => {
          const on = filter === tile.key
          return (
            <button key={tile.key} onClick={() => setFilter(on ? 'all' : tile.key)} className={'text-left bg-white rounded-2xl border shadow-sm p-4 transition-all active:scale-[0.99] ' + (on ? 'border-[#115997] ring-2 ring-[#115997]/15' : 'border-gray-100 hover:shadow-md hover:border-gray-200')}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-gray-500">{tile.label}</p>
                <span className={'w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center flex-shrink-0 shadow-sm ' + tile.tint}><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tile.icon} /></svg></span>
              </div>
              <p className="text-3xl font-bold text-gray-900 tabular-nums leading-none mt-1">{getStatusCount(tile.key)}</p>
              <p className="text-[11px] font-semibold text-gray-400 mt-2">{tile.sub}</p>
            </button>
          )
        })}
      </div>

      {/* Search and sort */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-3 animate-[fadeUp_0.4s_ease-out]">
        <div className="relative flex-1">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input type="text" placeholder="Search name, email, phone, service..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ fontSize: '16px' }} className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
        </div>
        <ThemedSelect value={sortBy} onChange={setSortBy} className="sm:w-56" buttonClassName="px-3.5 py-3 bg-white border border-gray-200 rounded-xl text-sm" options={[{ value: 'newest', label: 'Newest First' }, { value: 'oldest', label: 'Oldest First' }, { value: 'scheduled', label: 'By Scheduled Date' }]} />
      </div>

      {/* Stage pills */}
      <div className="mb-4 -mx-4 px-4 overflow-x-auto scrollbar-hide animate-[fadeUp_0.45s_ease-out]">
        <div className="flex gap-2 sm:flex-wrap">
          {statuses.map((status) => {
            const stage = STAGE_BY_KEY[status.value]
            const on = filter === status.value
            return (
              <button key={status.value} onClick={() => setFilter(status.value)} className={'flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-semibold border transition-all active:scale-95 ' + (on ? (stage ? stage.pillActive : 'bg-[#115997] text-white border-[#115997]') : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300')}>
                {stage && <span className={'w-2 h-2 rounded-full ' + stage.dot} />}
                {status.label}
                <span className={'tabular-nums ' + (on ? 'opacity-70' : 'text-gray-400')}>{getStatusCount(status.value)}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100 animate-[fadeUp_0.5s_ease-out]">
        <div className="px-4 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-700">{filtered.length} {filtered.length === 1 ? 'request' : 'requests'}{filter !== 'all' ? ` in ${getStatusLabel(filter)}` : ''}</p>
          {filter !== 'all' && <button onClick={() => setFilter('all')} className="text-xs font-semibold text-[#115997] hover:underline">Show All</button>}
        </div>
        {filtered.length === 0 ? <div className="p-10 sm:p-14 text-center"><p className="text-gray-400 font-medium">{search ? 'No requests match your search' : 'No requests here yet'}</p></div> : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50/70"><tr className="text-xs font-semibold text-gray-500"><th className="px-5 py-3 text-left">Customer</th><th className="px-5 py-3 text-left">Service</th><th className="px-5 py-3 text-left">Stage</th>{user?.role === 'admin' && <th className="px-5 py-3 text-left">Assigned</th>}<th className="px-5 py-3 text-left">Scheduled</th><th className="px-5 py-3 text-left">Came In</th><th className="px-5 py-3 text-right">Reach Out</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((contact) => {
                    const age = ageTone(contact)
                    const src = sourcePill(contact)
                    return (
                      <tr key={contact.id} onClick={() => router.push('/admin/contacts/' + contact.id)} className="hover:bg-gray-50/70 transition-colors cursor-pointer group">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className={'w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0 ' + getStatusBadge(contact.status)}>{(contact.name || '?').charAt(0).toUpperCase()}</span>
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-900 text-sm group-hover:text-[#115997] transition-colors">{contact.name}</p>
                              <p className="text-xs text-gray-400 mt-0.5 tabular-nums">{formatPhone(contact.phone)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5"><span className="inline-flex px-2 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 text-gray-700">{contact.service_type || 'Not Set'}</span></td>
                        <td className="px-5 py-3.5"><div className="flex items-center gap-1.5 flex-wrap"><span className={'inline-flex px-2 py-1 rounded-lg text-[11px] font-semibold ' + getStatusBadge(contact.status)}>{getStatusLabel(contact.status)}</span>{age && <span className={'inline-flex px-2 py-1 rounded-lg text-[11px] font-semibold ' + age.cls}>{age.label}</span>}</div></td>
                        {user?.role === 'admin' && <td className="px-5 py-3.5 text-sm text-gray-600">{contact.assigned_user?.name || <span className="text-gray-300">Nobody</span>}</td>}
                        <td className="px-5 py-3.5 text-sm text-gray-600">{contact.scheduled_date ? formatDate(contact.scheduled_date) : <span className="text-gray-300">Not yet</span>}</td>
                        <td className="px-5 py-3.5"><p className="text-sm text-gray-700">{timeAgo(contact.created_at)}</p><span className={'inline-flex mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ' + src.cls}>{src.label}</span></td>
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          {hasPhone(contact) ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <a href={'tel:' + contact.phone} className="h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"><PhoneIcon className="w-3.5 h-3.5" />Call</a>
                              <Link href={textHref(contact)} className="h-9 px-3 rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"><TextIcon className="w-3.5 h-3.5" />Text</Link>
                            </div>
                          ) : <span className="block text-right text-xs text-gray-300">No phone</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="md:hidden divide-y divide-gray-100">
              {filtered.map((contact) => {
                const age = ageTone(contact)
                const src = sourcePill(contact)
                return (
                  <div key={contact.id} className="p-4">
                    <Link href={'/admin/contacts/' + contact.id} className="flex items-start gap-3 active:opacity-70">
                      <span className={'w-11 h-11 rounded-xl flex items-center justify-center text-base font-bold flex-shrink-0 ' + getStatusBadge(contact.status)}>{(contact.name || '?').charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-gray-900 truncate">{contact.name}</p>
                          <span className="text-[11px] text-gray-400 flex-shrink-0 mt-0.5">{timeAgo(contact.created_at)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                          <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + getStatusBadge(contact.status)}>{getStatusLabel(contact.status)}</span>
                          {age && <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + age.cls}>{age.label}</span>}
                          {contact.service_type && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 text-gray-700">{contact.service_type}</span>}
                          <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + src.cls}>{src.label}</span>
                          {contact.scheduled_date && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-violet-50 text-violet-700">{formatDate(contact.scheduled_date)}</span>}
                        </div>
                      </div>
                    </Link>
                    {hasPhone(contact) && (
                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <a href={'tel:' + contact.phone} className="py-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"><PhoneIcon />Call</a>
                        <Link href={textHref(contact)} className="py-2.5 rounded-xl bg-violet-50 text-violet-700 text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"><TextIcon />Text</Link>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* Add Contact Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto animate-[fadeUp_0.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 sm:p-5 border-b border-gray-100">
              <div className="w-8 h-1 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between">
                <div><h3 className="text-lg font-bold text-gray-900">Add Request</h3><p className="text-xs text-gray-400 mt-0.5">Manual entry for phone-in leads or referrals</p></div>
                <button onClick={() => setShowAdd(false)} className="text-gray-400 hover:text-gray-600 p-1"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {addError && <div className="rounded-xl p-3 text-sm bg-red-50 border border-red-200 text-red-700">{addError}</div>}

              <div><label className="block text-xs text-gray-500 font-semibold mb-1">Name *</label><input type="text" value={newContact.name} onChange={(e) => setNewContact(p => ({ ...p, name: e.target.value }))} placeholder="Customer name" autoFocus style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" /></div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Phone *</label><input type="tel" value={newContact.phone} onChange={(e) => setNewContact(p => ({ ...p, phone: e.target.value }))} placeholder="(770) 000-0000" style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" /></div>
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Email</label><input type="email" value={newContact.email} onChange={(e) => setNewContact(p => ({ ...p, email: e.target.value }))} placeholder="Optional" style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" /></div>
              </div>

              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1">Service *</label>
                <ThemedSelect value={newContact.service_type} onChange={(v) => setNewContact(p => ({ ...p, service_type: v, custom_service: '' }))} placeholder="Select Service" options={SERVICE_OPTIONS.map(x => ({ value: x, label: x }))} />
                {newContact.service_type === 'Other' && <input type="text" value={newContact.custom_service} onChange={(e) => setNewContact(p => ({ ...p, custom_service: e.target.value }))} placeholder="Describe the service..." style={{ fontSize: '16px' }} className="w-full mt-2 px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />}
              </div>

              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1">Initial Stage</label>
                <ThemedSelect value={newContact.initial_status} onChange={(v) => setNewContact(p => ({ ...p, initial_status: v }))} options={PIPELINE_STAGES.map(x => ({ value: x.key, label: x.label }))} />
                <p className="text-[10px] text-gray-400 mt-1">Defaults to New. Skip ahead if they{"'"}re already past first contact.</p>
              </div>

              <div><label className="block text-xs text-gray-500 font-semibold mb-1">Address</label><input type="text" value={newContact.address} onChange={(e) => setNewContact(p => ({ ...p, address: e.target.value }))} placeholder="Optional" style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" /></div>

              <div><label className="block text-xs text-gray-500 font-semibold mb-1">Notes</label><textarea value={newContact.message} onChange={(e) => setNewContact(p => ({ ...p, message: e.target.value }))} rows={2} placeholder="What they said, what they want..." style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none resize-none transition-all" /></div>
            </div>

            <div className="p-4 sm:p-5 border-t border-gray-100 flex items-center gap-3">
              <button onClick={() => setShowAdd(false)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-colors">Cancel</button>
              <button onClick={handleAddContact} disabled={saving || !isAddValid} className="flex-1 py-3 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a] disabled:opacity-40 shadow-sm shadow-[#115997]/20 transition-all">{saving ? 'Adding...' : 'Add Request'}</button>
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowHelp(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100">
              <div className="w-8 h-1 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-gray-900">Requests Help</h3><button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button></div>
            </div>
            <div className="p-5 space-y-5">
              <div><h4 className="text-sm font-bold text-gray-800 mb-1">What is this page?</h4><p className="text-sm text-gray-500 leading-relaxed">Every person who fills out the form on the website shows up here. Tap Add Request to enter a phone-in lead or a referral yourself. Call and Text buttons on each row reach the customer in one tap.</p></div>
              <div><h4 className="text-sm font-bold text-gray-800 mb-1">Pipeline stages</h4><p className="text-sm text-gray-500 leading-relaxed">Each request moves through stages from New to Complete (or Lost). Tap a colored tile or pill to see just that stage.</p></div>
              <div><h4 className="text-sm font-bold text-gray-800 mb-1">Tap a contact</h4><p className="text-sm text-gray-500 leading-relaxed">Open their page to change the stage, schedule a date, add notes and see everything that has happened.</p></div>
            </div>
            <div className="p-5 border-t border-gray-100"><button onClick={() => setShowHelp(false)} className="w-full py-3 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a] transition-colors">Got it</button></div>
          </div>
        </div>
      )}
    </div>
  )
}