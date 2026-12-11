'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import EmailComposer from '../../components/EmailComposer'
import { useAdminAuth } from '../../layout'
import ThemedSelect from '../../components/ThemedSelect'
import EstimateFlow, { TextSheet, ReviewSheet, hasRealPhone, useCall } from '../../components/EstimateFlow'
import SourceBadge from '../../components/SourceBadge'
import {
  normalizeStage, getStage, estimateStep, getRecommendedAction, followUpLabel, prettyDate, daysFromToday, TAGS, STAGE_BY_KEY, SERVICE_OPTIONS,
} from '../../../../lib/pipeline'

// One person: who they are, where their estimate or job is, and every way to
// reach them (call, text, inbox, email, review text) without leaving the page.

const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')
const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')
const formatPhone = (p) => { const c = digits(p); if (!c || /^0+$/.test(c)) return ''; return c.length === 10 ? `(${c.slice(0, 3)}) ${c.slice(3, 6)}-${c.slice(6)}` : p }
const realEmail = (e) => (e && e !== 'noemail@placeholder.com' ? e : '')
const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 604800) return Math.floor(s / 86400) + 'd ago'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
const msgTime = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const inputCls = 'w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none bg-white'

const METHOD_LABEL = { text: 'Sent a text', call_no_answer: 'Called, no answer', voicemail: 'Left a voicemail', talked: 'Talked to them', email: 'Sent an email', in_person: 'Met in person' }

function activityLine(e) {
  if (e.type === 'outreach') return { dot: 'bg-purple-400', title: 'Email: ' + (e.subject || 'No subject'), note: e.body ? e.body.slice(0, 400) : null }
  switch (e.action) {
    case 'follow_up': return { dot: 'bg-amber-400', title: 'Follow-up: ' + (METHOD_LABEL[e.new_value] || e.new_value), note: e.note }
    case 'inspection_booked': return { dot: 'bg-cyan-400', title: `Inspection booked for ${prettyDate(e.new_value)}${e.note ? ', ' + e.note : ''}` }
    case 'quote_given': return { dot: 'bg-indigo-400', title: `Quote given: ${money(e.new_value)}`, note: e.note }
    case 'follow_up_moved': return { dot: 'bg-gray-400', title: `Next follow-up moved to ${prettyDate(e.new_value)}`, note: e.note }
    case 'job_updated': return { dot: 'bg-violet-400', title: `Job date set to ${e.new_value === 'no date' ? 'no date' : prettyDate(e.new_value)}` }
    case 'created': return { dot: 'bg-blue-400', title: 'Estimate created', note: e.note }
    case 'status_change':
      if (normalizeStage(e.old_value) === normalizeStage(e.new_value)) return { dot: 'bg-blue-400', title: `Moved along as ${STAGE_BY_KEY[normalizeStage(e.new_value)]?.label || e.new_value}`, note: e.note }
      return { dot: 'bg-blue-400', title: `${STAGE_BY_KEY[normalizeStage(e.old_value)]?.label || e.old_value || 'Start'} to ${STAGE_BY_KEY[normalizeStage(e.new_value)]?.label || e.new_value}`, note: e.note }
    case 'review_request_sent': return { dot: 'bg-amber-400', title: 'Google review text sent', note: e.note }
    case 'review_link_opened': return { dot: 'bg-emerald-400', title: 'Opened the Google review link' }
    case 'review_reminder_sent': return { dot: 'bg-amber-300', title: 'Google review reminder sent', note: e.note }
    case 'sms_sent': return { dot: 'bg-violet-400', title: 'Text sent', note: e.note }
    case 'thumbtack_message': return { dot: 'bg-sky-400', title: 'Thumbtack message', note: e.note }
    case 'thumbtack_review': return { dot: 'bg-amber-400', title: 'Thumbtack review', note: e.note }
    case 'thumbtack_review_asked': return { dot: 'bg-sky-400', title: 'Asked for a Thumbtack review', note: e.note }
    case 'call_started': return { dot: 'bg-emerald-400', title: 'Called', note: e.note }
    case 'call': return { dot: 'bg-emerald-400', title: 'Call: ' + (METHOD_LABEL[e.new_value] || e.new_value), note: e.note }
    case 'call_cancelled': return { dot: 'bg-gray-300', title: 'Tapped Call, did not call' }
    default: return { dot: 'bg-gray-300', title: e.action, note: e.note }
  }
}

const Icon = ({ d, className = 'w-5 h-5' }) => <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} /></svg>
const IC = {
  call: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  text: 'M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z',
  inbox: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
  email: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  star: 'M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z',
  map: 'M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
}

// Big colored action tile. Missing info shows the tile greyed out with the reason,
// so the row always has six tiles and nothing jumps around.
// Apple Maps app icon, drawn small: map, highway and the blue location arrow.
function AppleMapsLogo({ className = 'w-5 h-5', muted = false }) {
  return (
    <svg className={className + (muted ? ' opacity-30 grayscale' : '')} viewBox="0 0 24 24" aria-hidden="true">
      <defs><clipPath id="apple-maps-clip"><rect width="24" height="24" rx="5.5" /></clipPath></defs>
      <g clipPath="url(#apple-maps-clip)">
        <rect width="24" height="24" fill="#F3EFE4" />
        <path d="M0 13.5 L10.5 24 H0z" fill="#A8DB8F" />
        <path d="M14 0 H24 V7z" fill="#A8DB8F" />
        <path d="M24 2.5 L2.5 24 H7.5 L24 7.5z" fill="#F5B83D" />
        <path d="M0 6 L18 24 H16.4 L0 7.6z" fill="#FFFFFF" />
        <circle cx="16.2" cy="8.6" r="4.4" fill="#1C7EF7" stroke="#FFFFFF" strokeWidth="0.9" />
        <path d="M16.2 5.9 L18.3 11 L16.2 9.9 L14.1 11z" fill="#FFFFFF" />
      </g>
      <rect x="0.25" y="0.25" width="23.5" height="23.5" rx="5.3" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="0.5" />
    </svg>
  )
}

const appleMapsUrl = (address) => 'https://maps.apple.com/?daddr=' + encodeURIComponent(address || '')

function ActionTile({ icon, logo, label, sub, tone, onClick, href, external, off }) {
  const cls = 'flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3.5 px-2 text-center transition-all active:scale-[0.97] ' + (off ? 'bg-gray-50 text-gray-300 cursor-not-allowed' : tone)
  const inner = <>{logo || <Icon d={icon} className="w-5 h-5" />}<span className="text-[13px] font-bold leading-none">{label}</span>{sub && <span className={'text-[10px] font-semibold leading-none ' + (off ? 'text-gray-300' : 'opacity-70')}>{sub}</span>}</>
  if (off) return <div className={cls} title={sub}>{inner}</div>
  if (href) return external ? <a href={href} onClick={onClick} target={external === 'blank' ? '_blank' : undefined} rel="noopener noreferrer" className={cls}>{inner}</a> : <Link href={href} className={cls}>{inner}</Link>
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

export default function ContactPage() {
  const { user, hasPermission } = useAdminAuth()
  const params = useParams()
  const router = useRouter()
  const id = params.id
  const [c, setC] = useState(null)
  const [outreachLog, setOutreachLog] = useState([])
  const [activityLog, setActivityLog] = useState([])
  const [teamUsers, setTeamUsers] = useState([])
  const [thread, setThread] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [dirty, setDirty] = useState(false)

  const canMessage = hasPermission('messaging')
  const canEmail = hasPermission('email')

  const fillForm = (f) => setForm({ name: f.name || '', phone: formatPhone(f.phone), email: realEmail(f.email), service_type: f.service_type || '', address: f.address || '', scope_of_work: f.scope_of_work || '', notes: f.notes || '', assigned_to: f.assigned_to || '' })

  const fetchRecord = useCallback(async () => {
    try {
      const r = await fetch('/api/contact'); const res = await r.json()
      const f = (res.data || []).find(s => s.id === id)
      if (f) { setC(f); fillForm(f); setDirty(false) } else setError('Not found')
    } catch { setError('Failed to load') } finally { setLoading(false) }
  }, [id])
  const fetchOutreach = useCallback(async () => { try { const r = await fetch('/api/admin/outreach?contact_id=' + id); const d = await r.json(); if (d.outreach) setOutreachLog(d.outreach) } catch {} }, [id])
  const fetchActivity = useCallback(async () => { try { const r = await fetch('/api/admin/activity?contact_id=' + id); const d = await r.json(); if (d.activity) setActivityLog(d.activity) } catch {} }, [id])

  const phoneDigits = c ? digits(c.phone) : ''
  const hasPhone = c ? hasRealPhone(c) : false

  const fetchThread = useCallback(async () => {
    if (!user || !canMessage || !hasPhone) return
    try {
      const r = await fetch('/api/admin/inbox/thread?phone=' + encodeURIComponent('+1' + phoneDigits), { headers: { 'x-admin-user-id': user.id } })
      const d = await r.json()
      setThread(r.ok ? (d.messages || []) : [])
    } catch { setThread([]) }
  }, [user, canMessage, hasPhone, phoneDigits])

  useEffect(() => {
    if (!id || !user) return
    fetchRecord(); fetchOutreach(); fetchActivity()
    if (user.role === 'admin') fetch('/api/admin/users').then(r => r.json()).then(d => setTeamUsers((d.users || []).filter(u => u.is_active))).catch(() => {})
  }, [id, user, fetchRecord, fetchOutreach, fetchActivity])
  useEffect(() => { fetchThread() }, [fetchThread])

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 3500) }
  const onChanged = (updated, msg) => { if (updated) { setC(prev => ({ ...prev, ...updated })); if (!dirty) fillForm({ ...c, ...updated }) } if (msg) flash(msg); fetchActivity(); fetchThread() }
  const setField = (k, v) => { setForm(p => ({ ...p, [k]: v })); setDirty(true) }
  const call = useCall({ record: c, user, canMessage: hasPermission('messaging'), onChanged })

  const save = async () => {
    setSaving(true); setError('')
    try {
      const r = await fetch('/api/admin/estimates', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-user-id': user.id }, body: JSON.stringify({ action: 'update_info', id, ...form, assigned_to: user.role === 'admin' ? form.assigned_to : undefined }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Failed to save')
      if (d.data) { setC(prev => ({ ...prev, ...d.data })); fillForm({ ...c, ...d.data }) }
      setDirty(false); setEditing(false); flash('Saved')
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }
  const cancelEdit = () => { fillForm(c); setDirty(false); setEditing(false) }

  const handleDelete = async () => {
    if (!confirm('Delete this contact permanently?')) return
    setDeleting(true)
    try { await fetch('/api/admin/outreach', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact_id: id }) }); router.push('/admin/contacts') }
    catch { setError('Failed to delete'); setDeleting(false) }
  }

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
  if (!c) return <div className="px-4 py-12 text-center"><p className="text-gray-400 mb-4">{error || 'Not found'}</p><Link href="/admin/contacts" className="text-[#115997] font-semibold text-sm">Back To Contacts</Link></div>

  const stage = normalizeStage(c.status)
  const step = stage === 'estimate' ? estimateStep(c) : null
  const rec = getRecommendedAction(stage, c)
  const fu = followUpLabel(c.next_follow_up)
  const email = realEmail(c.email)
  const STEPS = [['estimate', 'Estimate'], ['job', 'Job'], ['completed', 'Completed']]
  const stepIndex = stage === 'lost' ? -1 : STEPS.findIndex(s => s[0] === stage)
  const history = [...activityLog.filter(a => !(a.action === 'status_change' && normalizeStage(a.old_value) === normalizeStage(a.new_value))).map(a => ({ ...a, type: 'activity' })), ...outreachLog.map(o => ({ ...o, type: 'outreach' }))].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const lastReview = activityLog.find(a => a.action === 'review_request_sent')
  const inboxHref = '/admin/messaging?' + new URLSearchParams({ to: phoneDigits, name: c.name || '' }).toString()
  const recentTexts = (thread || []).slice(-6)


  const detailsCard = (
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-500" />Contact Details</h3>
              {!editing ? <button onClick={() => setEditing(true)} className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200">Edit</button>
                : <div className="flex gap-2"><button onClick={cancelEdit} className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-xs font-semibold">Cancel</button><button onClick={save} disabled={saving} className="px-3 py-1.5 rounded-lg bg-[#115997] text-white text-xs font-semibold disabled:opacity-40">{saving ? 'Saving...' : 'Save'}</button></div>}
            </div>
            {editing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Name</label><input value={form.name} onChange={(e) => setField('name', e.target.value)} style={{ fontSize: '16px' }} className={inputCls} /></div>
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Phone</label><input value={form.phone} onChange={(e) => setField('phone', e.target.value)} type="tel" style={{ fontSize: '16px' }} className={inputCls} /></div>
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Email</label><input value={form.email} onChange={(e) => setField('email', e.target.value)} type="email" style={{ fontSize: '16px' }} className={inputCls} /></div>
                <div><label className="block text-xs text-gray-500 font-semibold mb-1">Service</label><ThemedSelect value={form.service_type} onChange={(v) => setField('service_type', v)} placeholder="Service" options={SERVICE_OPTIONS.map(s => ({ value: s, label: s }))} /></div>
                <div className="sm:col-span-2"><label className="block text-xs text-gray-500 font-semibold mb-1">Property Address</label><input value={form.address} onChange={(e) => setField('address', e.target.value)} placeholder="Street, city" autoComplete="street-address" style={{ fontSize: '16px' }} className={inputCls} /></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#F5F6F8] rounded-xl p-3 min-w-0"><p className="text-[11px] text-gray-500 font-semibold mb-0.5">Phone</p>{hasPhone ? <a href={'tel:' + phoneDigits} onClick={call.start} className="font-semibold text-[#115997] text-sm hover:underline">{formatPhone(c.phone)}</a> : <button onClick={() => setEditing(true)} className="text-sm font-semibold text-amber-600">Add phone</button>}</div>
                <div className="bg-[#F5F6F8] rounded-xl p-3 min-w-0"><p className="text-[11px] text-gray-500 font-semibold mb-0.5">Email</p>{email ? <a href={'mailto:' + email} className="font-semibold text-[#115997] text-sm break-all hover:underline">{email}</a> : <button onClick={() => setEditing(true)} className="text-sm font-semibold text-amber-600">Add email</button>}</div>
                <div className="bg-[#F5F6F8] rounded-xl p-3 min-w-0"><p className="text-[11px] text-gray-500 font-semibold mb-0.5">Address</p>{c.address ? <a href={appleMapsUrl(c.address)} target="_blank" rel="noopener noreferrer" className="font-semibold text-gray-800 text-sm hover:text-[#115997]">{c.address}</a> : <button onClick={() => setEditing(true)} className="text-sm font-semibold text-amber-600">Add address</button>}</div>
                <div className="bg-[#F5F6F8] rounded-xl p-3 min-w-0"><p className="text-[11px] text-gray-500 font-semibold mb-0.5">Service</p><p className="font-semibold text-gray-800 text-sm">{c.service_type || 'Not set'}</p></div>
              </div>
            )}
            {c.message && <div className="mt-3"><p className="text-xs text-gray-500 font-semibold mb-1.5">Their Message</p><p className="text-sm text-gray-700 bg-[#F5F6F8] rounded-xl p-3 leading-relaxed whitespace-pre-wrap">{c.message}</p></div>}
            <div className="mt-3 flex items-center gap-1.5 flex-wrap"><span className="text-xs text-gray-500 font-semibold">Came From</span><SourceBadge contact={c} size="md" showSaid /></div>
          </div>
  )

  return (
    <div className="px-4 py-5 sm:py-8 pb-24">
      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-gray-900 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-xl animate-[fadeUp_0.2s_ease-out] max-w-[90vw] text-center">{toast}</div>}

      {/* Header */}
      <div className="mb-4 animate-[fadeUp_0.3s_ease-out]">
        <Link href="/admin/contacts" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-[#115997] mb-3 transition-colors"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>Contacts</Link>
        <div className="flex items-start gap-3">
          <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-[#115997] text-white text-lg font-bold flex items-center justify-center flex-shrink-0 shadow-sm">{(c.name || '?').charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight truncate">{c.name}</h1>
            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + getStage(stage).badge}>{getStage(stage).label}</span>
              {step && <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + step.cls}>{step.label}</span>}
              {(c.tags || []).map(t => TAGS[t] && <span key={t} className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + TAGS[t].cls}>{TAGS[t].label}</span>)}
              {c.service_type && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 text-gray-700">{c.service_type}</span>}
              <span className="text-xs text-gray-400">Came in {timeAgo(c.created_at)}</span>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl p-3 text-sm bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Reach them */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4 animate-[fadeUp_0.33s_ease-out]">
        <ActionTile icon={IC.call} label="Call" sub={hasPhone ? formatPhone(c.phone) : 'No phone'} tone="bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20" href={'tel:' + phoneDigits} onClick={call.start} external off={!hasPhone} />
        <ActionTile icon={IC.text} label="Text" sub={hasPhone ? 'Pick a message' : 'No phone'} tone="bg-violet-50 text-violet-700 hover:bg-violet-100" onClick={() => setSheet('text')} off={!hasPhone} />
        <ActionTile icon={IC.inbox} label="Inbox" sub={!hasPhone ? 'No phone' : !canMessage ? 'No access' : thread?.length ? `${thread.length} texts` : 'Conversation'} tone="bg-sky-50 text-sky-700 hover:bg-sky-100" href={inboxHref} off={!hasPhone || !canMessage} />
        <ActionTile icon={IC.email} label="Email" sub={email ? 'Write one' : 'No email'} tone="bg-blue-50 text-blue-700 hover:bg-blue-100" onClick={canEmail ? () => setComposerOpen(true) : undefined} href={canEmail ? undefined : 'mailto:' + email} external={!canEmail} off={!email} />
        <ActionTile icon={IC.star} label="Review" sub={!hasPhone ? 'No phone' : !canMessage ? 'No access' : lastReview ? 'Sent ' + timeAgo(lastReview.created_at) : 'Google review'} tone="bg-amber-50 text-amber-700 hover:bg-amber-100" onClick={() => setSheet('review')} off={!hasPhone || !canMessage} />
        <ActionTile logo={<AppleMapsLogo muted={!c.address} />} label="Maps" sub={c.address ? 'Directions' : 'No address'} tone="bg-white border border-gray-200 text-gray-800 hover:bg-gray-50" href={appleMapsUrl(c.address)} external="blank" off={!c.address} />
      </div>

      <div className="lg:hidden mb-4 animate-[fadeUp_0.35s_ease-out]">{detailsCard}</div>

      {/* Where they are + next step */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 mb-4 animate-[fadeUp_0.36s_ease-out]">
        {stage === 'lost' ? (
          <div className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-gray-100 text-gray-500 flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></span><div><p className="text-sm font-bold text-gray-800">Lost</p><p className="text-xs text-gray-500">{c.close_reason || 'No reason given'}{c.lost_at ? ` · ${timeAgo(c.lost_at)}` : ''}</p></div></div>
        ) : (
          <div className="flex items-center">
            {STEPS.map(([k, label], i) => (
              <div key={k} className="flex items-center flex-1 last:flex-none">
                <div className="flex items-center gap-2">
                  <span className={'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ' + (i < stepIndex ? 'bg-emerald-500 text-white' : i === stepIndex ? 'bg-[#115997] text-white ring-4 ring-[#115997]/15' : 'bg-gray-100 text-gray-400')}>{i < stepIndex ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg> : i + 1}</span>
                  <span className={'text-sm font-semibold ' + (i === stepIndex ? 'text-gray-900' : i < stepIndex ? 'text-emerald-700' : 'text-gray-400')}>{label}</span>
                </div>
                {i < STEPS.length - 1 && <div className={'flex-1 h-0.5 mx-3 rounded ' + (i < stepIndex ? 'bg-emerald-400' : 'bg-gray-200')} />}
              </div>
            ))}
          </div>
        )}
        {rec && <div className={'mt-4 rounded-xl px-3.5 py-3 flex items-center gap-2.5 ' + (rec.urgency === 'high' ? 'bg-amber-50' : 'bg-blue-50')}>{rec.urgency === 'high' && <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse flex-shrink-0" />}<p className={'text-sm font-semibold ' + (rec.urgency === 'high' ? 'text-amber-800' : 'text-blue-800')}>{rec.text}</p></div>}
        <div className="mt-4"><EstimateFlow record={c} user={user} canMessage={canMessage} onChanged={onChanged} contactButtons={false} /></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 animate-[fadeUp_0.45s_ease-out]">
        <div className="lg:col-span-2 space-y-4">
          {/* Texts */}
          {hasPhone && canMessage && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-3">
                <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-violet-500" />Texts{thread?.length ? <span className="text-gray-400 font-normal">({thread.length})</span> : null}</h3>
                <div className="flex items-center gap-2">
                  <Link href={inboxHref} className="text-xs font-semibold text-[#115997] hover:underline">Open In Inbox</Link>
                  <button onClick={() => setSheet('text')} className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700">New Text</button>
                </div>
              </div>
              {thread === null ? <div className="p-6 flex justify-center"><div className="w-6 h-6 border-[3px] border-violet-500 border-t-transparent rounded-full animate-spin" /></div>
                : recentTexts.length === 0 ? <p className="p-6 text-center text-sm text-gray-400">No texts with them yet</p>
                : (
                  <div className="p-4 space-y-2.5 bg-[#F7F8FA]">
                    {thread.length > recentTexts.length && <Link href={inboxHref} className="block text-center text-xs font-semibold text-gray-500 hover:text-[#115997]">See all {thread.length} in the Inbox</Link>}
                    {recentTexts.map((m, i) => {
                      const out = m.direction === 'outbound'
                      return (
                        <div key={m.id || i} className={'flex ' + (out ? 'justify-end' : 'justify-start')}>
                          <div className="max-w-[85%]">
                            <div className={'rounded-2xl px-3.5 py-2.5 ' + (out ? 'text-white' : 'bg-white border border-gray-100 text-gray-800')} style={{ backgroundColor: out ? (m.status === 'failed' ? '#b91c1c' : '#115997') : undefined, borderBottomRightRadius: out ? 4 : 16, borderBottomLeftRadius: out ? 16 : 4 }}>
                              <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">{m.body}</p>
                            </div>
                            <p className={'text-[10px] text-gray-400 mt-0.5 ' + (out ? 'text-right' : '')}>{msgTime(m.created_at)}{out && m.status === 'failed' ? ' · Not delivered' : ''}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
            </div>
          )}

          {/* Contact details: on big screens it sits here, on phones it is up top */}
          <div className="hidden lg:block">{detailsCard}</div>

          {/* Scope of work: what the estimate covers. Follow-up texts use it. */}
          {normalizeStage(c.status) !== 'lost' && (
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-1 text-sm flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-indigo-500" />Scope Of Work</h3>
            <p className="text-[11px] text-gray-500 mb-2.5">Texts say: &quot;the estimate we sent over for the <span className="font-semibold text-[#115997]">{(form.scope_of_work || '').trim() || 'scope of work'}</span>&quot;</p>
            <input value={form.scope_of_work || ''} onChange={(e) => setField('scope_of_work', e.target.value)} placeholder="e.g. full crawl space encapsulation" style={{ fontSize: '16px' }} className={inputCls} />
            {dirty && !editing && <button onClick={save} disabled={saving} className="mt-2 px-4 py-2 bg-[#115997] text-white text-sm font-semibold rounded-xl disabled:opacity-40">{saving ? 'Saving...' : 'Save Scope'}</button>}
          </div>
          )}

          {/* Notes */}
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-3 text-sm flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-500" />Notes</h3>
            <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} rows={Math.min(10, Math.max(3, Math.ceil((form.notes || '').length / 70) + (form.notes || '').split('\n').length - 1))} placeholder="Anything the team should know..." style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} />
            {dirty && !editing && <button onClick={save} disabled={saving} className="mt-2 px-4 py-2 bg-[#115997] text-white text-sm font-semibold rounded-xl disabled:opacity-40">{saving ? 'Saving...' : 'Save Notes'}</button>}
          </div>

          {/* History */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
            <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100"><h3 className="font-bold text-gray-900 text-sm flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-gray-400" />History <span className="text-gray-400 font-normal">({history.length})</span></h3></div>
            {history.length === 0 ? <p className="p-8 text-center text-gray-400 text-sm">Nothing logged yet</p> : (
              <div className="divide-y divide-gray-50">
                {history.map(e => {
                  const l = activityLine(e)
                  return (
                    <div key={e.type + e.id} className="px-4 sm:px-5 py-3 flex items-start gap-3">
                      <span className={'w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ' + l.dot} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-800">{l.title}</p>
                        {l.note && <p className="text-xs text-gray-500 mt-0.5 whitespace-pre-wrap">{l.note}</p>}
                        <p className="text-[11px] text-gray-400 mt-0.5">{timeAgo(e.created_at)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Side (first on phones so the follow-up date is near the top) */}
        <div className="space-y-4 order-first lg:order-none">
          {stage === 'estimate' && (
            <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
              <h3 className="font-bold text-gray-900 mb-3 text-sm">Follow-Up</h3>
              <span className={'inline-flex px-2.5 py-1 rounded-lg text-sm font-bold ' + fu.tone}>{fu.text}</span>
              {c.next_follow_up && daysFromToday(c.next_follow_up) > 1 && <p className="text-xs text-gray-500 mt-1.5">{prettyDate(c.next_follow_up, { weekday: 'long', month: 'long', day: 'numeric' })}</p>}
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="bg-[#F5F6F8] rounded-xl p-2.5"><p className="text-[11px] text-gray-500 font-semibold">Tries</p><p className="text-lg font-bold text-gray-900 tabular-nums">{c.followup_count || 0}</p></div>
                <div className="bg-[#F5F6F8] rounded-xl p-2.5"><p className="text-[11px] text-gray-500 font-semibold">Last Reached Out</p><p className="text-sm font-bold text-gray-900 mt-0.5">{c.last_follow_up_at ? timeAgo(c.last_follow_up_at) : 'Never'}</p></div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-3 text-sm">{stage === 'estimate' ? 'Estimate' : 'Job'}</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-cyan-50 rounded-xl p-2.5"><p className="text-[11px] text-cyan-700 font-semibold">Inspection</p><p className="text-sm font-bold text-gray-900 mt-0.5">{c.scheduled_date ? prettyDate(c.scheduled_date) : 'Not booked'}</p>{c.scheduled_time && <p className="text-[11px] text-gray-500">{c.scheduled_time}</p>}</div>
              <div className="bg-indigo-50 rounded-xl p-2.5"><p className="text-[11px] text-indigo-700 font-semibold">Quote</p><p className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">{Number(c.quoted_amount) > 0 ? money(c.quoted_amount) : 'Not yet'}</p></div>
              {stage !== 'estimate' && <>
                <div className="bg-violet-50 rounded-xl p-2.5"><p className="text-[11px] text-violet-700 font-semibold">Job Date</p><p className="text-sm font-bold text-gray-900 mt-0.5">{c.job_date ? prettyDate(c.job_date) : 'Not set'}</p>{c.job_time && <p className="text-[11px] text-gray-500">{c.job_time}</p>}</div>
                <div className="bg-emerald-50 rounded-xl p-2.5"><p className="text-[11px] text-emerald-700 font-semibold">Job Price</p><p className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">{Number(c.job_amount) > 0 ? money(c.job_amount) : 'Not set'}</p></div>
              </>}
            </div>
            {c.job_id && <Link href="/admin/schedule" className="mt-3 block text-center text-xs font-semibold text-[#115997] hover:underline">See it on the Schedule</Link>}
          </div>

          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-3 text-sm">Google Review</h3>
            <div className="flex items-center justify-between gap-3">
              <span className={'px-2.5 py-1 rounded-lg text-xs font-bold ' + (lastReview ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>{lastReview ? 'Asked ' + timeAgo(lastReview.created_at) : 'Not asked yet'}</span>
              {hasPhone && canMessage && <button onClick={() => setSheet('review')} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600">{lastReview ? 'Send Again' : 'Send'}</button>}
            </div>
          </div>

        </div>
      </div>

      {hasPermission('delete_contacts') && <div className="mt-6 flex justify-center"><button onClick={handleDelete} disabled={deleting} className="px-5 py-2.5 text-sm font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete Contact'}</button></div>}

      {call.sheet}
      {sheet === 'text' && <TextSheet record={c} user={user} canMessage={canMessage} onClose={() => setSheet(null)} onDone={(d, m) => { setSheet(null); onChanged(d, m) }} />}
      {sheet === 'review' && <ReviewSheet record={c} user={user} onClose={() => setSheet(null)} onDone={(d, m) => { setSheet(null); onChanged(d, m) }} />}
      <EmailComposer isOpen={composerOpen} onClose={() => setComposerOpen(false)} contact={c} onSent={() => { fetchOutreach(); fetchActivity() }} />
    </div>
  )
}
