'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useAdminAuth } from './layout'
import { normalizeStage, estimateStep, followUpLabel, todayET, daysFromToday, TAGS, isNewLead, needsDoneCheck, jobDoneBy } from '../../lib/pipeline'
import { NewEstimateSheet, JobDoneCheck } from './components/EstimateFlow'
import SourceBadge from './components/SourceBadge'

// Admin home: what needs doing right now, then today's crew and schedule,
// then how the website is doing this week.

const Icon = ({ d, className = 'w-5 h-5', sw = 1.8 }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={sw} d={d} /></svg>
)
const I = {
  inbox: 'M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4',
  chat: 'M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z',
  phone: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  clock: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  bell: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  doc: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  eye: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  money: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  users: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
  followup: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  camera: 'M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z M15 13a3 3 0 11-6 0 3 3 0 016 0z',
  chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  star: 'M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z',
  schedule: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  arrow: 'M9 5l7 7-7 7',
}

const SOURCE_NAMES = { direct: 'Direct', google: 'Google', bing: 'Bing', facebook: 'Facebook', instagram: 'Instagram', nextdoor: 'Nextdoor', yelp: 'Yelp', chatgpt: 'ChatGPT', gbp: 'Google Business Profile', homeadvisor: 'HomeAdvisor' }

const todayStr = () => new Date().toLocaleDateString('en-CA')
const formatPhone = (p) => { if (!p || p === '0000000000') return ''; const c = p.replace(/\D/g, '').replace(/^1(\d{10})$/, '$1'); return c.length === 10 ? `(${c.slice(0, 3)}) ${c.slice(3, 6)}-${c.slice(6)}` : p }
// New leads (nobody has reached them yet) and follow-ups due are separate lists,
// so a fresh website lead never sits under a pile of older follow-ups.
function splitContacts(contacts) {
  const etToday = todayET()
  const estimates = contacts.filter(c => normalizeStage(c.status) === 'estimate')
  const newLeads = estimates.filter(c => isNewLead(c, etToday)).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const newIds = new Set(newLeads.map(c => c.id))
  const followUps = estimates
    .filter(c => !newIds.has(c.id) && c.next_follow_up && c.next_follow_up <= etToday)
    .sort((a, b) => (a.next_follow_up || '0').localeCompare(b.next_follow_up || '0'))
  const jobs = contacts.filter(c => normalizeStage(c.status) === 'job')
  // Jobs whose done-by day has come: ask if they are finished.
  const doneChecks = jobs.filter(c => needsDoneCheck(c, etToday)).sort((a, b) => (jobDoneBy(a) || '').localeCompare(jobDoneBy(b) || ''))
  return { estimates, newLeads, followUps, jobs, doneChecks }
}


function ContactRow({ c, fresh }) {
  const step = estimateStep(c)
  const f = followUpLabel(c.next_follow_up)
  return (
    <Link href={'/admin/contacts/' + c.id} className="px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-gray-50/70 active:bg-gray-100/70 transition-colors group">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span className={'w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold ' + (fresh ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700')}>{(c.name || '?').charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-[#115997] transition-colors">{c.name}</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            {fresh
              ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">Came In {timeAgo(c.created_at)}</span>
              : <span className={'text-[10px] font-bold px-1.5 py-0.5 rounded-md ' + f.tone}>{f.text}</span>}
            {fresh && <SourceBadge contact={c} />}
            {!fresh && <span className={'text-[10px] font-semibold px-1.5 py-0.5 rounded-md ' + step.cls}>{step.label}</span>}
            {c.call_pending_at && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-red-50 text-red-700">Call Result Needed</span>}
            {(c.tags || []).map(tg => TAGS[tg] && <span key={tg} className={'text-[10px] font-semibold px-1.5 py-0.5 rounded-md ' + TAGS[tg].cls}>{TAGS[tg].label}</span>)}
            {c.service_type && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-600">{c.service_type}</span>}
          </div>
        </div>
      </div>
      <svg className="w-4 h-4 text-gray-300 group-hover:text-[#115997] flex-shrink-0 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
    </Link>
  )
}

const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return Math.floor(s / 86400) + 'd ago' }
const formatTime = (ts) => (ts ? new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '')
const elapsed = (clockIn) => { const s = Math.floor((Date.now() - new Date(clockIn)) / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h > 0 ? `${h}h ${m}m` : `${m}m` }
const changePct = (now, prev) => (prev ? Math.round(((now - prev) / prev) * 100) : null)

function Card({ title, dot, href, linkLabel, count, children, className = '' }) {
  return (
    <section className={'bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col ' + className}>
      <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={'w-2.5 h-2.5 rounded-full flex-shrink-0 ' + dot} />
          <h3 className="font-bold text-gray-900 text-sm truncate">{title}</h3>
          {count > 0 && <span className="text-[11px] font-bold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-md tabular-nums">{count}</span>}
        </div>
        {href && (
          <Link href={href} className="flex items-center gap-0.5 text-xs font-semibold text-[#115997] hover:underline flex-shrink-0">
            {linkLabel}<Icon d={I.arrow} className="w-3.5 h-3.5" sw={2.2} />
          </Link>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  )
}

function EmptyState({ icon, text, href, linkLabel }) {
  return (
    <div className="px-5 py-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3 text-gray-300"><Icon d={icon} className="w-6 h-6" sw={1.5} /></div>
      <p className="text-sm text-gray-400 font-medium">{text}</p>
      {href && <Link href={href} className="text-xs text-[#115997] font-semibold mt-2 inline-block hover:underline">{linkLabel}</Link>}
    </div>
  )
}

export default function DashboardPage() {
  const { user, hasPermission } = useAdminAuth()
  const [loading, setLoading] = useState(true)
  const [d, setD] = useState(null)
  const [showNew, setShowNew] = useState(false)
  const [toast, setToast] = useState('')

  const can = {
    requests: hasPermission('contacts'),
    messaging: hasPermission('messaging'),
    analytics: hasPermission('dashboard'),
    crew: hasPermission('timesheets'),
    expenses: hasPermission('jobs') || hasPermission('timesheets'),
  }

  const load = useCallback(async () => {
    if (!user?.id) return
    const headers = { 'x-admin-user-id': user.id }
    const today = todayStr()
    const get = (url, fallback, opts) => fetch(url, opts).then(r => (r.ok ? r.json() : fallback)).catch(() => fallback)
    const weekAgo = new Date(Date.now() - 7 * 864e5)

    const [usersData, jobsData, crewData, timesheetsData, contactsData, site, inbox] = await Promise.all([
      get('/api/admin/users', { users: [] }),
      get('/api/admin/jobs', { jobs: [] }),
      get('/api/admin/job-crew/bulk', { by_job: {}, by_user: {} }),
      get(`/api/admin/timesheets?start=${today}T00:00:00.000Z&end=${today}T23:59:59.999Z`, { entries: [] }),
      get('/api/contact', { data: [] }),
      get(`/api/admin/analytics?from=${encodeURIComponent(weekAgo.toISOString())}&to=${encodeURIComponent(new Date().toISOString())}`, null, { headers }),
      hasPermission('messaging') ? get('/api/admin/inbox', null, { headers }) : Promise.resolve(null),
    ])

    const activeUsers = (usersData.users || []).filter(u => u.is_active)
    const allJobs = jobsData.jobs || []
    const entries = timesheetsData.entries || []
    const contacts = contactsData.data || []

    // Crew on the clock right now
    const openEntries = entries.filter(e => !e.clock_out)
    const activeCrew = activeUsers.filter(u => openEntries.some(e => e.user_id === u.id)).map(u => ({ ...u, entry: openEntries.find(e => e.user_id === u.id) }))

    // Jobs on today's schedule
    const byJob = crewData.by_job || {}
    const todayJobs = allJobs.filter(j => {
      if (!j.date_start || j.status === 'completed' || j.status === 'cancelled') return false
      return today >= j.date_start && today <= (j.date_end || j.date_start)
    }).map(j => ({ ...j, crew: byJob[j.id] || [] }))

    // Upcoming estimates and jobs this week
    const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7)
    const weekEndStr = weekEnd.toLocaleDateString('en-CA')
    const upcoming = []
    for (const c of contacts) {
      const st = normalizeStage(c.status)
      if (st === 'estimate' && c.scheduled_date && c.scheduled_date >= today && c.scheduled_date <= weekEndStr) upcoming.push({ ...c, ev_kind: 'Estimate', ev_date: c.scheduled_date, ev_time: c.scheduled_time })
      if (st === 'job' && c.job_date && c.job_date >= today && c.job_date <= weekEndStr) upcoming.push({ ...c, ev_kind: 'Job', ev_date: c.job_date, ev_time: c.job_time })
    }
    upcoming.sort((a, b) => (a.ev_date + (a.ev_time || '')).localeCompare(b.ev_date + (b.ev_time || '')))
    upcoming.splice(6)

    // Headline counts (estimate follow-ups use Atlanta's date)
    const { estimates, newLeads, followUps, jobs, doneChecks } = splitContacts(contacts)
    const unread = (inbox?.conversations || []).filter(c => (c.unread_count || 0) > 0)

    setD({
      contacts, estimates, newLeads, followUps, jobs, doneChecks, unread, activeCrew, todayJobs, upcoming,
      crewTotal: activeUsers.filter(u => u.role === 'member').length,
      site: site && site.totals ? site : null,
    })
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => { load() }, [load])

  if (loading || !d) return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'
  const t = d.site?.totals || {}
  const p = d.site?.previous || {}
  const callChange = changePct(t.call_clicks || 0, p.call_clicks || 0)

  const overdue = d.followUps.filter(c => c.next_follow_up && daysFromToday(c.next_follow_up) < 0).length
  const jobsWeek = d.jobs.filter(c => { const x = daysFromToday(c.job_date); return x !== null && x >= 0 && x <= 7 }).length
  const onChanged = (updated, msg) => {
    if (msg) { setToast(msg); setTimeout(() => setToast(''), 3500) }
    if (!updated) return
    setD(prev => {
      const contacts = prev.contacts.some(c => c.id === updated.id) ? prev.contacts.map(c => (c.id === updated.id ? { ...c, ...updated } : c)) : [updated, ...prev.contacts]
      return { ...prev, contacts, ...splitContacts(contacts) }
    })
  }

  // Four headline tiles, each one opens the place you act on it.
  const tiles = [
    { label: 'Follow-Ups Due', value: d.followUps.length, sub: overdue ? `${overdue} overdue` : 'All on time', subTone: overdue ? 'text-red-600' : 'text-gray-400', href: '/admin/contacts?tab=due', icon: I.bell, tint: 'from-amber-400 to-amber-600' },
    { label: 'New Leads', value: d.newLeads.length, sub: d.newLeads.length ? 'Nobody has reached them yet' : 'Everyone has been reached', subTone: d.newLeads.length ? 'text-emerald-700' : 'text-gray-400', href: '/admin/contacts?tab=new', icon: I.doc, tint: 'from-emerald-400 to-emerald-600' },
    { label: 'Jobs Booked', value: d.jobs.length, sub: jobsWeek ? `${jobsWeek} this week` : 'None this week', subTone: 'text-gray-400', href: '/admin/contacts?tab=job', icon: I.schedule, tint: 'from-violet-500 to-violet-700' },
    can.messaging
      ? { label: 'Unread Texts', value: d.unread.length, sub: d.unread.length ? 'Customers waiting on you' : 'Inbox is clear', subTone: d.unread.length ? 'text-violet-600' : 'text-gray-400', href: '/admin/messaging', icon: I.chat, tint: 'from-fuchsia-500 to-fuchsia-700' }
      : { label: 'Call Clicks This Week', value: t.call_clicks || 0, sub: callChange == null ? 'From the website' : `${callChange > 0 ? '+' : ''}${callChange}% vs last week`, subTone: 'text-gray-400', href: '/admin/analytics', icon: I.phone, tint: 'from-emerald-500 to-emerald-700' },
  ]

  const shortcuts = [
    { href: '/admin/contacts', label: 'Contacts', icon: I.doc, tone: 'bg-blue-50 text-blue-600' },
    { href: '/admin/messaging', label: 'Inbox', icon: I.chat, tone: 'bg-violet-50 text-violet-600' },
    { href: '/admin/calendar', label: 'Calendar', icon: I.calendar, tone: 'bg-cyan-50 text-cyan-600' },
    { href: '/admin/schedule', label: 'Schedule', icon: I.schedule, tone: 'bg-indigo-50 text-indigo-600' },
    { href: '/admin/expenses', label: 'Receipts', icon: I.camera, tone: 'bg-emerald-50 text-emerald-600' },
    { href: '/admin/reviews', label: 'Reviews', icon: I.star, tone: 'bg-amber-50 text-amber-600' },
  ]


  const newLeadsCard = (
    <Card title="New Leads" dot="bg-emerald-500" href="/admin/contacts?tab=new" linkLabel={d.newLeads.length > 6 ? `All ${d.newLeads.length}` : 'Contacts'} count={d.newLeads.length}>
      {d.newLeads.length === 0 ? <EmptyState icon={I.doc} text="No new leads waiting. Everyone has been reached." /> : (
        <div className="divide-y divide-gray-50">{d.newLeads.slice(0, 6).map(c => <ContactRow key={c.id} c={c} fresh />)}</div>
      )}
    </Card>
  )

  // Only shows when a job's done-by day has come.
  const doneCard = d.doneChecks.length > 0 && (
    <Card title="Is This Job Done?" dot="bg-amber-500 animate-pulse" href="/admin/contacts?tab=job" linkLabel="Jobs" count={d.doneChecks.length}>
      <div className="divide-y divide-gray-50">{d.doneChecks.map(c => <JobDoneCheck key={c.id} record={c} user={user} canMessage={can.messaging} onChanged={onChanged} />)}</div>
    </Card>
  )

  return (
    <div className="px-4 py-5 sm:py-8 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5 animate-[fadeUp_0.3s_ease-out]">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">{greeting}, {user?.name?.split(' ')[0]}</h2>
          <p className="text-gray-400 text-sm mt-0.5">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          {can.expenses && (
            <Link href="/admin/expenses" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors">
              <Icon d={I.camera} className="w-4 h-4" sw={2} />Upload Receipt
            </Link>
          )}
          <button onClick={() => setShowNew(true)} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#115997] hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>New Estimate
          </button>
        </div>
      </div>

      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-gray-900 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-xl animate-[fadeUp_0.2s_ease-out] max-w-[90vw] text-center">{toast}</div>}
      {showNew && <NewEstimateSheet user={user} onClose={() => setShowNew(false)} onDone={(data, msg) => { setShowNew(false); onChanged(data, msg) }} />}

      {/* Phone: the main action, then shortcuts */}
      <button onClick={() => setShowNew(true)} className="sm:hidden w-full mb-3 py-3.5 rounded-2xl text-white font-semibold bg-[#115997] shadow-sm shadow-[#115997]/25 flex items-center justify-center gap-2 active:scale-[0.99]">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>New Estimate
      </button>
      {doneCard && <div className="sm:hidden mb-4 animate-[fadeUp_0.35s_ease-out]">{doneCard}</div>}
      <div className="sm:hidden mb-4 animate-[fadeUp_0.35s_ease-out]">{newLeadsCard}</div>
      <div className="grid grid-cols-3 gap-2 mb-5 sm:hidden">
        {shortcuts.map(s => (
          <Link key={s.href} href={s.href} className="bg-white rounded-2xl border border-gray-100 shadow-sm py-3 flex flex-col items-center gap-1.5 active:scale-[0.97] transition-transform">
            <span className={'w-10 h-10 rounded-xl flex items-center justify-center ' + s.tone}><Icon d={s.icon} /></span>
            <span className="text-[11px] font-semibold text-gray-600">{s.label}</span>
          </Link>
        ))}
      </div>

      {doneCard && <div className="hidden sm:block mb-5 animate-[fadeUp_0.35s_ease-out]">{doneCard}</div>}

      {/* Headline tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5 animate-[fadeUp_0.35s_ease-out]">
        {tiles.map(tile => (
          <Link key={tile.label} href={tile.href} className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:shadow-md hover:border-gray-200 transition-all active:scale-[0.99]">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 [text-wrap:balance]">{tile.label}</p>
              <span className={'w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center flex-shrink-0 shadow-sm ' + tile.tint}><Icon d={tile.icon} className="w-[18px] h-[18px]" sw={2} /></span>
            </div>
            <p className="text-3xl font-bold text-gray-900 tabular-nums leading-none mt-1">{tile.value}</p>
            <p className={'text-[11px] font-semibold mt-2 ' + tile.subTone}>{tile.sub}</p>
          </Link>
        ))}
      </div>

      {/* Requests + website */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 mb-4 sm:mb-5 animate-[fadeUp_0.45s_ease-out]">
        {/* On phones New Leads sits right under New Estimate instead */}
        <div className="hidden sm:grid">{newLeadsCard}</div>

        <Card title="Follow-Ups Due" dot="bg-amber-500" href="/admin/contacts?tab=due" linkLabel={d.followUps.length > 6 ? `All ${d.followUps.length}` : 'Contacts'} count={d.followUps.length}>
          {d.followUps.length === 0 ? <EmptyState icon={I.bell} text="All caught up. No follow-ups due." href="/admin/contacts?tab=estimate" linkLabel="See open estimates" /> : (
            <div className="divide-y divide-gray-50">{d.followUps.slice(0, 6).map(c => <ContactRow key={c.id} c={c} />)}</div>
          )}
        </Card>

        <Card title="Website This Week" dot="bg-emerald-500" href={can.analytics ? '/admin/analytics' : null} linkLabel="Analytics">
          {!d.site ? <EmptyState icon={I.chart} text="No website data yet" /> : (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Visitors', value: t.visitors || 0, tone: 'bg-sky-50 text-sky-700' },
                  { label: 'Call Clicks', value: t.call_clicks || 0, tone: 'bg-emerald-50 text-emerald-700' },
                  { label: 'Requests', value: t.leads || 0, tone: 'bg-blue-50 text-blue-700' },
                ].map(x => (
                  <div key={x.label} className={'rounded-xl px-2 py-2.5 text-center ' + x.tone}>
                    <p className="text-xl font-bold tabular-nums leading-none">{x.value}</p>
                    <p className="text-[10px] font-semibold mt-1 opacity-80">{x.label}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-500 mb-1.5">Top Call Buttons</p>
                {(d.site.call_buttons || []).length === 0 ? <p className="text-xs text-gray-400">No call clicks yet this week</p> : (
                  <ul className="space-y-1.5">
                    {d.site.call_buttons.slice(0, 3).map(b => (
                      <li key={b.label} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-gray-700">{b.label}</span>
                        <span className="font-bold tabular-nums text-gray-900 bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md">{b.clicks}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-500 mb-1.5">Where Visitors Came From</p>
                {(d.site.sources || []).length === 0 ? <p className="text-xs text-gray-400">No visits yet this week</p> : (
                  <div className="flex flex-wrap gap-1.5">
                    {d.site.sources.slice(0, 5).map(s => (
                      <span key={s.source + s.medium} className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg bg-gray-100 text-gray-700">
                        {SOURCE_NAMES[s.source] || s.source}<span className="text-gray-400 tabular-nums">{s.sessions}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Today */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 animate-[fadeUp_0.5s_ease-out]">
        <Card title="Coming Up This Week" dot="bg-violet-500" href="/admin/calendar" linkLabel="Calendar" count={d.upcoming.length}>
          {d.upcoming.length === 0 ? <EmptyState icon={I.calendar} text="No inspections or jobs this week" href="/admin/calendar" linkLabel="Open calendar" /> : (
            <div className="divide-y divide-gray-50">
              {d.upcoming.map(ev => {
                const date = new Date(ev.ev_date + 'T00:00:00')
                const isToday = ev.ev_date === todayStr()
                return (
                  <Link key={ev.id + ev.ev_kind} href={'/admin/contacts/' + ev.id} className="px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-gray-50/70 transition-colors group">
                    <span className={'w-11 h-11 rounded-xl flex flex-col items-center justify-center flex-shrink-0 ' + (isToday ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700')}>
                      <span className="text-[9px] font-bold leading-none">{isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                      <span className="text-base font-extrabold leading-none mt-0.5">{date.getDate()}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-[#115997]">{ev.name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className={'text-[10px] font-semibold px-1.5 py-0.5 rounded-md ' + (ev.ev_kind === 'Job' ? 'bg-violet-100 text-violet-700' : 'bg-cyan-100 text-cyan-700')}>{ev.ev_kind}</span>
                        {ev.ev_time && <span className="text-[11px] text-gray-500 tabular-nums">{ev.ev_time}</span>}
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>

        <Card title="Today's Jobs" dot="bg-[#115997]" href="/admin/schedule" linkLabel="Schedule" count={d.todayJobs.length}>
          {d.todayJobs.length === 0 ? <EmptyState icon={I.schedule} text="No jobs on the schedule today" href="/admin/schedule" linkLabel="Open schedule" /> : (
            <div className="divide-y divide-gray-50">
              {d.todayJobs.map(j => (
                <div key={j.id} className="px-4 sm:px-5 py-3">
                  <p className="text-sm font-semibold text-gray-900 truncate">{j.address}</p>
                  {j.client && <p className="text-xs text-gray-400 mt-0.5">{j.client}</p>}
                  <div className="flex items-center gap-1.5 flex-wrap mt-2">
                    {j.crew.length ? j.crew.map(c => (
                      <span key={c.id} className="flex items-center gap-1 bg-gray-50 rounded-full pl-0.5 pr-2 py-0.5">
                        <span className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold" style={{ backgroundColor: c.user_color || '#115997' }}>{c.user_name?.charAt(0)}</span>
                        <span className="text-[11px] text-gray-600 font-medium">{c.user_name?.split(' ')[0]}</span>
                      </span>
                    )) : <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700">No crew assigned</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="On The Clock" dot="bg-emerald-400 animate-pulse" href="/admin/timesheets" linkLabel="Timesheets" count={d.activeCrew.length}>
          {d.activeCrew.length === 0 ? <EmptyState icon={I.users} text="Nobody clocked in right now" /> : (
            <div className="divide-y divide-gray-50">
              {d.activeCrew.map(u => (
                <div key={u.id} className="px-4 sm:px-5 py-3 flex items-center gap-3">
                  <span className="relative flex-shrink-0">
                    <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-sm" style={{ backgroundColor: u.color || '#115997' }}>{u.name?.charAt(0)}</span>
                    <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900">{u.name}</p>
                    <p className="text-xs text-gray-400 truncate">{u.entry?.entry_type === 'job' && u.entry?.job_address ? u.entry.job_address : 'General'} · since {formatTime(u.entry?.clock_in)}</p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg tabular-nums">{elapsed(u.entry?.clock_in)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
