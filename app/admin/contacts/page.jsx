'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAdminAuth } from '../layout'
import ThemedSelect from '../components/ThemedSelect'
import EstimateFlow, { NewEstimateSheet, hasRealPhone } from '../components/EstimateFlow'
import { BatchTextSheet, QueueStrip, useTextQueue } from '../components/BatchTexts'
import { normalizeStage, getStage, estimateStep, followUpLabel, prettyDate, todayET, daysFromToday, TAGS, isNewLead } from '../../../lib/pipeline'

// Contacts: everyone who asked for a price, one row per person, grouped by
// where they are in the flow. Tapping a row opens their contact page, where
// everything for that person happens.
//   Follow-Ups Due  every open estimate whose follow-up is today or late
//   Estimates       every open estimate, soonest follow-up first
//   Jobs            booked work, soonest date first
//   Completed / Lost / Everyone
// Searching always looks through everyone, whatever tab is open.

const SOURCE_NAMES = { google: 'Google', bing: 'Bing', facebook: 'Facebook', instagram: 'Instagram', nextdoor: 'Nextdoor', yelp: 'Yelp', chatgpt: 'ChatGPT', gbp: 'Google Profile', direct: 'Direct', homeadvisor: 'HomeAdvisor' }
const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')
const formatPhone = (p) => { const c = String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1'); if (!c || /^0+$/.test(c)) return ''; return c.length === 10 ? `(${c.slice(0, 3)}) ${c.slice(3, 6)}-${c.slice(6)}` : p }
const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 3600) return Math.max(1, Math.floor(s / 60)) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 2592000) return Math.floor(s / 86400) + 'd ago'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }

function sourcePill(c) {
  if (c.attribution?.source) return { label: SOURCE_NAMES[c.attribution.source] || c.attribution.source, cls: 'bg-emerald-50 text-emerald-700' }
  if (c.source === 'admin' || c.source === 'calendar' || c.source === 'manual') return { label: 'Added By Team', cls: 'bg-gray-100 text-gray-600' }
  if (c.source === 'meta_ads' || c.source === 'facebook') return { label: 'Meta Ads', cls: 'bg-indigo-50 text-indigo-700' }
  if (c.source === 'thumbtack') return { label: 'Thumbtack', cls: 'bg-sky-50 text-sky-700' }
  return { label: 'Website', cls: 'bg-sky-50 text-sky-700' }
}

const TABS = [
  { key: 'new', label: 'New Leads' },
  { key: 'due', label: 'Follow-Ups' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'estimate', label: 'Estimates' },
  { key: 'job', label: 'Jobs' },
  { key: 'completed', label: 'Completed' },
  { key: 'lost', label: 'Lost' },
  { key: 'all', label: 'Everyone' },
]

const queueTime = (d) => new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })

function RowPills({ r, queued }) {
  const s = normalizeStage(r.status)
  const step = s === 'estimate' ? estimateStep(r) : null
  const src = sourcePill(r)
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {step && <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + step.cls}>{step.label}</span>}
      {s !== 'estimate' && <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + getStage(s).badge}>{getStage(s).label}</span>}
      {(r.tags || []).map(t => TAGS[t] && <span key={t} className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + TAGS[t].cls}>{TAGS[t].label}</span>)}
      {r.service_type && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 text-gray-700">{r.service_type}</span>}
      <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + src.cls}>{src.label}</span>
      {r.call_pending_at && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700 ring-1 ring-red-100">Call Result Needed</span>}
      {queued && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700 ring-1 ring-sky-100">Text At {queueTime(queued.send_at)}</span>}
      {s !== 'lost' && r.scope_of_work && <p className="w-full text-xs text-indigo-700 font-medium mt-0.5 [text-wrap:pretty]">{r.scope_of_work}</p>}
    </div>
  )
}

function WhenCell({ r }) {
  const s = normalizeStage(r.status)
  if (s === 'estimate') {
    const f = followUpLabel(r.next_follow_up)
    return <div className="flex-shrink-0 text-right lg:text-left"><span className={'inline-flex px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ' + f.tone}>{f.text}</span><p className="text-[11px] text-gray-400 mt-1 whitespace-nowrap">{r.followup_count ? `${r.followup_count} ${r.followup_count === 1 ? 'try' : 'tries'}` : 'Not contacted yet'}</p></div>
  }
  if (s === 'job') {
    const d = daysFromToday(r.job_date)
    return <div className="flex-shrink-0 text-right lg:text-left"><span className={'inline-flex px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ' + (d === null ? 'bg-amber-50 text-amber-700' : d < 0 ? 'bg-red-50 text-red-700' : d === 0 ? 'bg-violet-100 text-violet-800' : 'bg-violet-50 text-violet-700')}>{d === null ? 'No date yet' : d === 0 ? 'Today' : prettyDate(r.job_date)}</span>{Number(r.job_amount) > 0 && <p className="text-[11px] text-gray-500 font-semibold mt-1 tabular-nums">{money(r.job_amount)}</p>}</div>
  }
  if (s === 'completed') return <p className="text-xs text-gray-500 flex-shrink-0">Done {r.completed_at ? timeAgo(r.completed_at) : ''}{Number(r.job_amount) > 0 && <span className="block font-semibold text-gray-700 tabular-nums">{money(r.job_amount)}</span>}</p>
  return <p className="text-xs text-gray-500 flex-shrink-0">{r.close_reason || 'Lost'}</p>
}

export default function ContactsPage() {
  const { user, hasPermission } = useAdminAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('new')
  const [tabPicked, setTabPicked] = useState(false)
  const [stepFilter, setStepFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('smart')
  const [showNew, setShowNew] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [toast, setToast] = useState('')
  const [blockedCount, setBlockedCount] = useState(0)
  const canMessage = hasPermission('messaging')
  const [batch, setBatch] = useState(null)
  const [queue, loadQueue] = useTextQueue(user)
  const queuedBy = useMemo(() => Object.fromEntries(queue.filter(q => q.status === 'scheduled' && q.contact_id).map(q => [q.contact_id, q])), [queue])

  const fetchRows = useCallback(async () => {
    if (!user) return
    try {
      const params = user.role === 'member' ? `?user_id=${user.id}&user_role=member` : ''
      const r = await fetch('/api/contact' + params); const res = await r.json(); if (res.data) setRows(res.data)
    } catch (e) { console.error('Failed to fetch:', e) }
    finally { setLoading(false) }
  }, [user])
  useEffect(() => { fetchRows() }, [fetchRows])

  useEffect(() => {
    if (user?.role !== 'admin') return
    fetch('/api/admin/blocked-submissions?count_only=1', { headers: { 'x-admin-user-id': user.id } })
      .then(r => r.ok ? r.json() : null).then(res => { if (res && typeof res.count === 'number') setBlockedCount(res.count) }).catch(() => {})
  }, [user])

  // ?new=1 opens the New Estimate window, ?tab=job etc. opens a tab.
  useEffect(() => {
    const t = searchParams.get('tab')
    if (t && TABS.some(x => x.key === t)) { setTab(t); setTabPicked(true) }
    const q = searchParams.get('q')
    if (q) setSearch(q)
    if (searchParams.get('new') === '1') { setShowNew(true); router.replace('/admin/contacts') }
  }, [searchParams, router])

  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3500) }
  const onChanged = (updated, msg) => {
    if (updated) setRows(prev => { const i = prev.findIndex(r => r.id === updated.id); if (i === -1) return [updated, ...prev]; const next = [...prev]; next[i] = { ...prev[i], ...updated }; return next })
    if (msg) flash(msg)
  }

  const today = todayET()
  const groups = useMemo(() => {
    const g = { new: [], due: [], reviews: [], estimate: [], job: [], completed: [], lost: [], all: rows }
    for (const r of rows) {
      const s = normalizeStage(r.status)
      g[s].push(r)
      // New leads get their own list; follow-ups are everyone already reached out to (or owed one).
      if (isNewLead(r, today)) g.new.push(r)
      else if (s === 'estimate' && (r.next_follow_up && r.next_follow_up <= today)) g.due.push(r)
      if (s === 'completed' && (r.tags || []).some(t => t === 'needs_review' || t === 'thumbtack_review')) g.reviews.push(r)
    }
    return g
  }, [rows, today])

  // Open on New Leads when someone is waiting, otherwise on Follow-Ups.
  useEffect(() => {
    if (loading || tabPicked) return
    setTabPicked(true)
    if (!groups.new.length) setTab('due')
  }, [loading, tabPicked, groups.new.length])

  const monthStart = today.slice(0, 8) + '01'
  const stats = useMemo(() => {
    const openQuoted = groups.estimate.reduce((s, r) => s + (Number(r.quoted_amount) || 0), 0)
    const jobValue = groups.job.reduce((s, r) => s + (Number(r.job_amount) || 0), 0)
    const doneMonth = groups.completed.filter(r => (r.completed_at || '').slice(0, 10) >= monthStart)
    return {
      overdue: groups.due.filter(r => r.next_follow_up && r.next_follow_up < today).length,
      openQuoted, jobValue,
      doneMonth: doneMonth.length,
      doneValue: doneMonth.reduce((s, r) => s + (Number(r.job_amount) || 0), 0),
      jobsWeek: groups.job.filter(r => { const d = daysFromToday(r.job_date); return d !== null && d >= 0 && d <= 7 }).length,
    }
  }, [groups, today, monthStart])

  const list = useMemo(() => {
    const searching = !!search.trim()
    let l = searching ? groups.all : (groups[tab] || [])
    if (!searching && (tab === 'estimate' || tab === 'due') && stepFilter !== 'all') {
      l = l.filter(r => stepFilter === 'missed' ? (r.tags || []).includes('needs_follow_up') : stepFilter === 'cold' ? (r.tags || []).includes('gone_cold') : estimateStep(r).key === stepFilter)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      const qd = q.replace(/\D/g, '')
      l = l.filter(r => [r.name, r.email, r.service_type, r.address, r.scope_of_work].some(v => (v || '').toLowerCase().includes(q)) || (qd.length >= 3 && String(r.phone || '').replace(/\D/g, '').includes(qd)))
    }
    const by = {
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      reviews: (a, b) => (a.name || '').localeCompare(b.name || ''),
      due: (a, b) => (a.next_follow_up || '0').localeCompare(b.next_follow_up || '0') || new Date(a.created_at) - new Date(b.created_at),
      estimate: (a, b) => (a.next_follow_up || '9').localeCompare(b.next_follow_up || '9') || new Date(b.created_at) - new Date(a.created_at),
      job: (a, b) => (a.job_date || '9').localeCompare(b.job_date || '9'),
      completed: (a, b) => new Date(b.completed_at || b.updated_at || 0) - new Date(a.completed_at || a.updated_at || 0),
      lost: (a, b) => new Date(b.lost_at || b.updated_at || 0) - new Date(a.lost_at || a.updated_at || 0),
      all: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    }
    const sorted = [...l]
    if (sortBy === 'newest') sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    else if (sortBy === 'oldest') sorted.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    else sorted.sort(searching ? by.all : by[tab])
    return sorted
  }, [groups, tab, stepFilter, search, sortBy])

  const stepCounts = useMemo(() => {
    const src = tab === 'due' ? groups.due : groups.estimate
    const c = { needs_inspection: 0, inspection: 0, needs_quote: 0, quoted: 0, missed: 0, cold: 0 }
    for (const r of src) { c[estimateStep(r).key]++; if ((r.tags || []).includes('needs_follow_up')) c.missed++; if ((r.tags || []).includes('gone_cold')) c.cold++ }
    return c
  }, [groups, tab])

  // "Text All" on the Follow-Ups list (whatever filter is on) and the Reviews list.
  const batchKind = !canMessage || search.trim() ? null
    : tab === 'due' ? 'follow_up'
    : tab === 'estimate' && stepFilter === 'missed' ? 'follow_up'
    : tab === 'reviews' ? 'review' : null
  const batchIds = batchKind ? list.filter(r => hasRealPhone(r) && !queuedBy[r.id]).map(r => r.id) : []

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>

  const tiles = [
    { key: 'new', label: 'New Leads', value: groups.new.length, sub: groups.new[0] ? `Newest: ${String(groups.new[0].name || '').split(' ')[0] || 'someone'}` : 'Nobody waiting', subTone: groups.new.length ? 'text-emerald-700' : 'text-gray-400', tint: 'from-emerald-400 to-emerald-600', icon: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z' },
    { key: 'due', label: 'Follow-Ups Due', value: groups.due.length, sub: stats.overdue ? `${stats.overdue} overdue` : 'All on time', subTone: stats.overdue ? 'text-red-600' : 'text-gray-400', tint: 'from-amber-400 to-amber-600', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
    { key: 'estimate', label: 'Open Estimates', value: groups.estimate.length, sub: stats.openQuoted ? `${money(stats.openQuoted)} quoted` : 'No quotes out yet', subTone: 'text-gray-400', tint: 'from-blue-500 to-[#115997]', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { key: 'reviews', label: 'Reviews To Ask', value: groups.reviews.length, sub: groups.reviews.length ? `${groups.reviews.filter(hasRealPhone).length} can get a text` : 'All asked', subTone: groups.reviews.length ? 'text-amber-700' : 'text-gray-400', tint: 'from-amber-300 to-orange-500', icon: 'M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z' },
    { key: 'job', label: 'Jobs Booked', value: groups.job.length, sub: stats.jobsWeek ? `${stats.jobsWeek} this week` : (stats.jobValue ? money(stats.jobValue) : 'None this week'), subTone: 'text-gray-400', tint: 'from-violet-500 to-violet-700', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
    { key: 'completed', label: 'Completed This Month', value: stats.doneMonth, sub: stats.doneValue ? money(stats.doneValue) : `${groups.completed.length} all time`, subTone: 'text-gray-400', tint: 'from-emerald-500 to-emerald-700', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  ]

  const STEP_CHIPS = [
    { key: 'all', label: 'All', cls: 'bg-gray-100 text-gray-700' },
    { key: 'missed', label: 'Missed Follow-Up', cls: 'bg-red-50 text-red-700', n: stepCounts.missed },
    { key: 'needs_inspection', label: 'Needs Inspection', cls: 'bg-sky-50 text-sky-700', n: stepCounts.needs_inspection },
    { key: 'inspection', label: 'Inspection Booked', cls: 'bg-cyan-50 text-cyan-700', n: stepCounts.inspection },
    { key: 'needs_quote', label: 'Needs Quote', cls: 'bg-amber-50 text-amber-700', n: stepCounts.needs_quote },
    { key: 'quoted', label: 'Quoted', cls: 'bg-indigo-50 text-indigo-700', n: stepCounts.quoted },
    { key: 'cold', label: 'Gone Cold', cls: 'bg-slate-100 text-slate-600', n: stepCounts.cold },
  ]

  return (
    <div className="px-4 py-5 sm:py-8 pb-24">
      <div className="flex items-center justify-between gap-3 mb-5 animate-[fadeUp_0.3s_ease-out]">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Contacts</h2>
          <p className="text-gray-400 text-sm mt-0.5 [text-wrap:pretty] hidden sm:block">Tap anyone to text them, follow up, book the job or send a review.</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setShowHelp(true)} aria-label="Help" className="w-10 h-10 flex items-center justify-center text-gray-400 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 hover:text-gray-600 transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.065 2.05-1.37 2.772-1.153.508.153.942.535 1.025 1.059.108.685-.378 1.232-.816 1.627-.39.354-.816.659-.816 1.267V13m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></button>
          {user?.role === 'admin' && <Link href="/admin/contacts/blocked" className="hidden sm:flex h-10 px-3 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all items-center gap-1.5">Blocked{blockedCount > 0 && <span className="min-w-[20px] h-5 px-1 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[11px] font-bold tabular-nums">{blockedCount}</span>}</Link>}
          <button onClick={() => setShowNew(true)} className="h-10 px-4 text-sm font-semibold text-white bg-[#115997] rounded-xl hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20 transition-all flex items-center gap-1.5"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg><span className="hidden sm:inline">New Estimate</span><span className="sm:hidden">New</span></button>
        </div>
      </div>

      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-gray-900 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-xl animate-[fadeUp_0.2s_ease-out] max-w-[90vw] text-center">{toast}</div>}

      <QueueStrip user={user} queue={queue} onChanged={() => { loadQueue(); flash('Stopped the texts that had not gone out') }} canMessage={canMessage} />

      {/* Tiles double as tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-4 animate-[fadeUp_0.35s_ease-out]">
        {tiles.map(t => {
          const on = tab === t.key
          return (
            <button key={t.key} onClick={() => { setTab(t.key); setStepFilter('all') }} className={'text-left bg-white rounded-2xl border shadow-sm p-4 transition-all active:scale-[0.99] ' + (on ? 'border-[#115997] ring-2 ring-[#115997]/15' : 'border-gray-100 hover:shadow-md hover:border-gray-200')}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-gray-500 [text-wrap:balance]">{t.label}</p>
                <span className={'w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center flex-shrink-0 shadow-sm ' + t.tint}><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={t.icon} /></svg></span>
              </div>
              <p className="text-3xl font-bold text-gray-900 tabular-nums leading-none mt-1">{t.value}</p>
              <p className={'text-[11px] font-semibold mt-2 ' + t.subTone}>{t.sub}</p>
            </button>
          )
        })}
      </div>

      {/* Tabs + search */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 mb-3 animate-[fadeUp_0.4s_ease-out]">
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl overflow-x-auto scrollbar-hide">
          {TABS.map(t => (
            <button key={t.key} onClick={() => { setTab(t.key); setStepFilter('all') }} className={'flex-shrink-0 px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all whitespace-nowrap ' + (tab === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800')}>
              {t.label} <span className="tabular-nums text-gray-400">{groups[t.key].length}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2 flex-1">
          <div className="relative flex-1">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input type="text" placeholder="Search everyone: name, phone, address..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ fontSize: '16px' }} className="w-full pl-10 pr-4 h-10 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
          </div>
          <ThemedSelect value={sortBy} onChange={setSortBy} className="w-44 flex-shrink-0" buttonClassName="h-10 px-3 bg-white border border-gray-200 rounded-xl text-sm" options={[{ value: 'smart', label: search.trim() || tab === 'all' ? 'Newest First' : tab === 'job' ? 'Soonest Job' : tab === 'due' || tab === 'estimate' ? 'Follow-Up Date' : tab === 'new' ? 'Newest First' : tab === 'reviews' ? 'Name' : 'Most Recent' }, { value: 'newest', label: 'Newest First' }, { value: 'oldest', label: 'Oldest First' }]} />
        </div>
      </div>

      {batchKind && batchIds.length > 0 && (
        <div className="mb-3 flex items-center gap-3 flex-wrap px-4 py-3 rounded-2xl bg-gradient-to-r from-[#115997]/[0.06] to-sky-50 border border-[#115997]/10">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-gray-900">{batchKind === 'review' ? 'Ask All Of Them For A Review' : 'Follow Up With All Of Them'}</p>
            <p className="text-xs text-gray-600 [text-wrap:pretty]">{batchIds.length} with a phone. Texts go out one at a time across the rest of the day.</p>
          </div>
          <button onClick={() => setBatch({ kind: batchKind, ids: batchIds })} className="h-10 px-4 rounded-xl bg-[#115997] text-white text-sm font-semibold hover:bg-[#0d4a7a] shadow-sm">Text All {batchIds.length}</button>
        </div>
      )}

      {search.trim() && <p className="text-xs font-semibold text-gray-500 mb-3">{list.length} {list.length === 1 ? 'match' : 'matches'} across everyone</p>}

      {!search.trim() && (tab === 'estimate' || tab === 'due') && (
        <div className="mb-4 -mx-4 px-4 overflow-x-auto scrollbar-hide">
          <div className="flex gap-1.5 sm:flex-wrap py-1">
            {STEP_CHIPS.filter(c => c.key === 'all' || c.n > 0).map(c => (
              <button key={c.key} onClick={() => setStepFilter(c.key)} className={'flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ' + c.cls + (stepFilter === c.key ? ' ring-2 ring-offset-1 ring-[#115997]/40' : ' opacity-80 hover:opacity-100')}>
                {c.label}{c.n !== undefined && <span className="tabular-nums opacity-70">{c.n}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100 animate-[fadeUp_0.45s_ease-out]">
        {list.length === 0 ? (
          <div className="p-10 sm:p-14 text-center">
            <p className="text-gray-500 font-semibold">{search ? 'Nothing matches your search' : tab === 'due' ? 'All caught up. No follow-ups due.' : tab === 'new' ? 'No new leads waiting. Everyone has been reached.' : tab === 'reviews' ? 'Nobody waiting on a review ask.' : 'Nothing here yet'}</p>
            {tab === 'due' && !search && <button onClick={() => setTab('estimate')} className="mt-2 text-sm font-semibold text-[#115997] hover:underline">See all open estimates</button>}
          </div>
        ) : (
          <>
            <div className="hidden lg:block">
              <table className="w-full">
                <thead className="bg-gray-50/70"><tr className="text-xs font-semibold text-gray-500"><th className="px-5 py-3 text-left">Customer</th><th className="px-5 py-3 text-left">Where They Are</th><th className="px-5 py-3 text-left w-40">{search.trim() || tab === 'all' ? 'Status' : tab === 'job' ? 'Job Date' : tab === 'completed' || tab === 'reviews' ? 'Completed' : tab === 'lost' ? 'Reason' : 'Next Follow-Up'}</th><th className="px-5 py-3 text-right">Next Step</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {list.map(r => (
                    <tr key={r.id} onClick={() => router.push('/admin/contacts/' + r.id)} className="hover:bg-gray-50/70 transition-colors cursor-pointer group">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className={'w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0 ' + getStage(r.status).badge}>{(r.name || '?').charAt(0).toUpperCase()}</span>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 text-sm group-hover:text-[#115997] transition-colors truncate">{r.name}</p>
                            <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[260px]">{[formatPhone(r.phone), r.address].filter(Boolean).join(' · ') || 'No phone'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5"><RowPills r={r} queued={queuedBy[r.id]} /></td>
                      <td className="px-5 py-3.5"><WhenCell r={r} /></td>
                      <td className="px-5 py-3.5"><EstimateFlow record={r} user={user} canMessage={canMessage} onChanged={onChanged} compact showCall={tab === 'new'} className="justify-end" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lg:hidden divide-y divide-gray-100">
              {list.map(r => (
                <div key={r.id} className="p-4">
                  <Link href={'/admin/contacts/' + r.id} className="flex items-start gap-3 active:opacity-70">
                    <span className={'w-11 h-11 rounded-xl flex items-center justify-center text-base font-bold flex-shrink-0 ' + getStage(r.status).badge}>{(r.name || '?').charAt(0).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><p className="font-semibold text-gray-900 truncate">{r.name}</p>{r.address && <p className="text-xs text-gray-400 truncate">{r.address}</p>}</div>
                        <WhenCell r={r} />
                      </div>
                      <div className="mt-1.5"><RowPills r={r} queued={queuedBy[r.id]} /></div>
                    </div>
                  </Link>
                  <EstimateFlow record={r} user={user} canMessage={canMessage} onChanged={onChanged} compact showCall={tab === 'new'} className="mt-3 [&>span>*]:flex-1 [&>span]:flex-1 [&>span]:flex [&_a]:h-10 [&_button]:h-10 [&_a]:w-full [&_button]:w-full" />
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {batch && <BatchTextSheet user={user} kind={batch.kind} ids={batch.ids} onClose={() => setBatch(null)} onDone={(msg) => { setBatch(null); loadQueue(); flash(msg) }} />}
      {showNew && <NewEstimateSheet user={user} onClose={() => setShowNew(false)} onDone={(data, msg) => { setShowNew(false); onChanged(data, msg); setTab('due') }} />}

      {showHelp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowHelp(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100"><div className="w-8 h-1 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" /><div className="flex items-center justify-between"><h3 className="text-lg font-bold text-gray-900">How Contacts Work</h3><button onClick={() => setShowHelp(false)} aria-label="Close" className="text-gray-400 hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button></div></div>
            <div className="p-5 space-y-4">
              {[
                ['One page per person', 'Tap anyone to open their contact page. Call, text, the Inbox conversation, email, the Google review text and every step of their estimate or job are all on that page.'],
                ['1. Estimate', 'Every website request lands here on its own, with a follow-up due the same day. Add phone-in or referral estimates with New Estimate.'],
                ['2. Follow up until they decide', 'Text opens a window with the right message for where they are (follow-up, quote check-in, job confirmation and more). Edit it, then tap Send. Nothing goes out until you do. Log is for calls: one tap for no answer, or pick what happened when you talked. The next follow-up date is set for you: 2 days, then 4, then 7. After 4 tries with no answer it is marked Gone Cold and checked every 2 weeks.'],
                ['3. Convert To Job', 'When they say yes. Add the job date, price and crew. It goes on the Schedule and Calendar.'],
                ['4. Job Completed', 'When the work is done. You see the Google review text before it sends and can send it right away.'],
                ['Where they are', 'Each estimate shows its real step: Needs Inspection, Inspection Booked, Needs Quote (inspected but no price yet) or Quoted. Missed Follow-Up marks older estimates nobody got back to.'],
              ].map(([h, t]) => <div key={h}><h4 className="text-sm font-bold text-gray-800 mb-1">{h}</h4><p className="text-sm text-gray-500 leading-relaxed">{t}</p></div>)}
            </div>
            <div className="p-5 border-t border-gray-100"><button onClick={() => setShowHelp(false)} className="w-full py-3 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a] transition-colors">Got It</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
