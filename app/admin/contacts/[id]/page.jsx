'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import EmailComposer from '../../components/EmailComposer'
import { useAdminAuth } from '../../layout'
import ThemedSelect from '../../components/ThemedSelect'
import EstimateFlow from '../../components/EstimateFlow'
import {
  normalizeStage, getStage, estimateStep, getRecommendedAction, followUpLabel, prettyDate, daysFromToday, TAGS, STAGE_BY_KEY,
} from '../../../../lib/pipeline'

// One estimate / job record: where it is in the flow, the next step as buttons,
// the details, notes and everything that has happened.

const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')
const formatPhone = (p) => { const c = String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1'); if (!c || /^0+$/.test(c)) return ''; return c.length === 10 ? `(${c.slice(0, 3)}) ${c.slice(3, 6)}-${c.slice(6)}` : p }
const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 604800) return Math.floor(s / 86400) + 'd ago'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }

const METHOD_LABEL = { text: 'Sent a text', call_no_answer: 'Called, no answer', voicemail: 'Left a voicemail', talked: 'Talked to them', email: 'Sent an email', in_person: 'Met in person' }

function activityLine(e) {
  if (e.type === 'outreach') return { tone: 'bg-purple-100 text-purple-600', title: 'Email: ' + (e.subject || 'No subject'), note: e.body ? e.body.slice(0, 160) : null }
  switch (e.action) {
    case 'follow_up': return { tone: 'bg-amber-100 text-amber-600', title: 'Follow-up: ' + (METHOD_LABEL[e.new_value] || e.new_value), note: e.note }
    case 'inspection_booked': return { tone: 'bg-cyan-100 text-cyan-600', title: `Inspection booked for ${prettyDate(e.new_value)}${e.note ? ', ' + e.note : ''}` }
    case 'quote_given': return { tone: 'bg-indigo-100 text-indigo-600', title: `Quote given: ${money(e.new_value)}`, note: e.note }
    case 'follow_up_moved': return { tone: 'bg-gray-100 text-gray-500', title: `Next follow-up moved to ${prettyDate(e.new_value)}`, note: e.note }
    case 'job_updated': return { tone: 'bg-violet-100 text-violet-600', title: `Job date set to ${e.new_value === 'no date' ? 'no date' : prettyDate(e.new_value)}` }
    case 'created': return { tone: 'bg-blue-100 text-blue-600', title: 'Estimate created', note: e.note }
    case 'status_change':
      if (normalizeStage(e.old_value) === normalizeStage(e.new_value)) return { tone: 'bg-blue-100 text-blue-600', title: `Moved along as ${STAGE_BY_KEY[normalizeStage(e.new_value)]?.label || e.new_value}`, note: e.note }
      return { tone: 'bg-blue-100 text-blue-600', title: `${STAGE_BY_KEY[normalizeStage(e.old_value)]?.label || e.old_value || 'Start'} to ${STAGE_BY_KEY[normalizeStage(e.new_value)]?.label || e.new_value}`, note: e.note }
    case 'review_request_sent': return { tone: 'bg-amber-100 text-amber-600', title: 'Google review text sent' }
    case 'sms_sent': return { tone: 'bg-green-100 text-green-600', title: 'Text sent', note: e.note }
    default: return { tone: 'bg-gray-100 text-gray-500', title: e.action, note: e.note }
  }
}

export default function RecordPage() {
  const { user, hasPermission } = useAdminAuth()
  const params = useParams()
  const router = useRouter()
  const id = params.id
  const [c, setC] = useState(null)
  const [outreachLog, setOutreachLog] = useState([])
  const [activityLog, setActivityLog] = useState([])
  const [teamUsers, setTeamUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [composerOpen, setComposerOpen] = useState(false)
  const [form, setForm] = useState({ notes: '', address: '', assigned_to: '' })
  const [dirty, setDirty] = useState(false)

  const fetchRecord = useCallback(async () => {
    try {
      const r = await fetch('/api/contact'); const res = await r.json()
      const f = (res.data || []).find(s => s.id === id)
      if (f) { setC(f); setForm({ notes: f.notes || '', address: f.address || '', assigned_to: f.assigned_to || '' }); setDirty(false) }
      else setError('Not found')
    } catch { setError('Failed to load') } finally { setLoading(false) }
  }, [id])
  const fetchOutreach = useCallback(async () => { try { const r = await fetch('/api/admin/outreach?contact_id=' + id); const d = await r.json(); if (d.outreach) setOutreachLog(d.outreach) } catch {} }, [id])
  const fetchActivity = useCallback(async () => { try { const r = await fetch('/api/admin/activity?contact_id=' + id); const d = await r.json(); if (d.activity) setActivityLog(d.activity) } catch {} }, [id])

  useEffect(() => {
    if (!id || !user) return
    fetchRecord(); fetchOutreach(); fetchActivity()
    if (user.role === 'admin') fetch('/api/admin/users').then(r => r.json()).then(d => setTeamUsers((d.users || []).filter(u => u.is_active))).catch(() => {})
  }, [id, user, fetchRecord, fetchOutreach, fetchActivity])

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 3500) }
  const onChanged = (updated, msg) => { if (updated) setC(prev => ({ ...prev, ...updated })); if (msg) flash(msg); fetchActivity() }
  const setField = (k, v) => { setForm(p => ({ ...p, [k]: v })); setDirty(true) }

  const save = async () => {
    setSaving(true); setError('')
    try {
      const r = await fetch('/api/contact', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, notes: form.notes, address: form.address || null, assigned_to: form.assigned_to || null }) })
      if (!r.ok) throw new Error()
      const d = await r.json(); if (d.data) setC(prev => ({ ...prev, ...d.data }))
      setDirty(false); flash('Saved')
    } catch { setError('Failed to save') } finally { setSaving(false) }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this record permanently?')) return
    setDeleting(true)
    try { await fetch('/api/admin/outreach', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact_id: id }) }); router.push('/admin/contacts') }
    catch { setError('Failed to delete'); setDeleting(false) }
  }

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
  if (!c) return <div className="px-4 py-12 text-center"><p className="text-gray-400 mb-4">{error || 'Not found'}</p><Link href="/admin/contacts" className="text-[#115997] font-semibold text-sm">Back To Estimates</Link></div>

  const stage = normalizeStage(c.status)
  const step = stage === 'estimate' ? estimateStep(c) : null
  const rec = getRecommendedAction(stage, c)
  const fu = followUpLabel(c.next_follow_up)
  const canMessage = hasPermission('messaging')
  const STEPS = [['estimate', 'Estimate'], ['job', 'Job'], ['completed', 'Completed']]
  const stepIndex = stage === 'lost' ? -1 : STEPS.findIndex(s => s[0] === stage)
  const history = [...activityLog.map(a => ({ ...a, type: 'activity' })), ...outreachLog.map(o => ({ ...o, type: 'outreach' }))].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  return (
    <div className="px-4 py-5 sm:py-8 pb-24">
      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-gray-900 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-xl animate-[fadeUp_0.2s_ease-out] max-w-[90vw] text-center">{toast}</div>}

      {/* Header */}
      <div className="mb-5 animate-[fadeUp_0.3s_ease-out]">
        <Link href="/admin/contacts" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-[#115997] mb-3 transition-colors"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>Estimates And Jobs</Link>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight truncate">{c.name}</h1>
            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + getStage(stage).badge}>{getStage(stage).label}</span>
              {step && <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + step.cls}>{step.label}</span>}
              {(c.tags || []).map(t => TAGS[t] && <span key={t} className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + TAGS[t].cls}>{TAGS[t].label}</span>)}
              {c.service_type && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 text-gray-700">{c.service_type}</span>}
              <span className="text-xs text-gray-400">Came in {timeAgo(c.created_at)}</span>
            </div>
          </div>
          {dirty && <button onClick={save} disabled={saving} className="px-4 py-2 bg-[#115997] text-white text-sm font-semibold rounded-xl hover:bg-[#0d4a7a] disabled:opacity-40 shadow-sm flex-shrink-0">{saving ? 'Saving...' : 'Save'}</button>}
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl p-3 text-sm bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Flow stepper */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 mb-4 animate-[fadeUp_0.35s_ease-out]">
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
        <div className="mt-4"><EstimateFlow record={c} user={user} canMessage={canMessage} onChanged={onChanged} /></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 animate-[fadeUp_0.45s_ease-out]">
        <div className="lg:col-span-2 space-y-4">
          {/* Customer */}
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-3 text-sm">Customer</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-[#F5F6F8] rounded-xl p-3"><p className="text-xs text-gray-500 font-semibold mb-0.5">Phone</p>{formatPhone(c.phone) ? <a href={'tel:' + String(c.phone).replace(/\D/g, '')} className="font-semibold text-[#115997] text-sm hover:underline">{formatPhone(c.phone)}</a> : <p className="text-sm text-gray-400">None</p>}</div>
              <div className="bg-[#F5F6F8] rounded-xl p-3"><p className="text-xs text-gray-500 font-semibold mb-0.5">Email</p>{c.email && c.email !== 'noemail@placeholder.com' ? <a href={'mailto:' + c.email} className="font-semibold text-[#115997] text-sm break-all hover:underline">{c.email}</a> : <p className="text-sm text-gray-400">None</p>}</div>
            </div>
            <div className="mt-3"><label className="block text-xs text-gray-500 font-semibold mb-1.5">Property Address</label><div className="flex gap-2"><input type="text" value={form.address} onChange={(e) => setField('address', e.target.value)} placeholder="Street, city" style={{ fontSize: '16px' }} className="flex-1 min-w-0 px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none" />{form.address.trim() && <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(form.address)} target="_blank" rel="noopener noreferrer" className="px-3.5 py-2.5 rounded-xl bg-[#115997]/[0.07] text-[#115997] text-sm font-semibold hover:bg-[#115997]/[0.12] flex-shrink-0">Map</a>}</div></div>
            {user?.role === 'admin' && <div className="mt-3"><label className="block text-xs text-gray-500 font-semibold mb-1.5">Assigned To</label><ThemedSelect value={form.assigned_to} onChange={(v) => setField('assigned_to', v)} options={[{ value: '', label: 'Nobody' }, ...teamUsers.map(u => ({ value: u.id, label: u.name }))]} /></div>}
            {c.message && <div className="mt-3"><p className="text-xs text-gray-500 font-semibold mb-1.5">Their Message</p><p className="text-sm text-gray-700 bg-[#F5F6F8] rounded-xl p-3 leading-relaxed whitespace-pre-wrap">{c.message}</p></div>}
            {c.referral_source && <p className="text-xs text-gray-500 mt-3">Found us through <span className="font-semibold text-gray-700">{c.referral_source}</span></p>}
          </div>

          {/* Notes */}
          <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 border border-gray-100">
            <h3 className="font-bold text-gray-900 mb-3 text-sm">Notes</h3>
            <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} rows={4} placeholder="Anything the team should know..." style={{ fontSize: '16px' }} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none resize-none text-sm" />
            {dirty && <button onClick={save} disabled={saving} className="mt-2 px-4 py-2 bg-[#115997] text-white text-sm font-semibold rounded-xl disabled:opacity-40">{saving ? 'Saving...' : 'Save'}</button>}
          </div>

          {/* History */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
            <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100"><h3 className="font-bold text-gray-900 text-sm">History <span className="text-gray-400 font-normal">({history.length})</span></h3></div>
            {history.length === 0 ? <p className="p-8 text-center text-gray-400 text-sm">Nothing logged yet</p> : (
              <div className="divide-y divide-gray-50">
                {history.map(e => {
                  const l = activityLine(e)
                  return (
                    <div key={e.type + e.id} className="px-4 sm:px-5 py-3 flex items-start gap-3">
                      <span className={'w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ' + l.tone.split(' ')[0].replace('100', '400')} />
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

        {/* Side */}
        <div className="space-y-4">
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

          {hasPermission('email') && c.email && c.email !== 'noemail@placeholder.com' && (
            <button onClick={() => setComposerOpen(true)} className="w-full flex items-center justify-center gap-2 py-3 bg-white text-gray-700 border border-gray-200 rounded-2xl font-semibold text-sm hover:bg-gray-50 shadow-sm"><svg className="w-4 h-4 text-[#115997]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>Send An Email</button>
          )}

          {hasPermission('delete_contacts') && <button onClick={handleDelete} disabled={deleting} className="w-full py-2.5 text-sm font-semibold text-red-600 bg-red-50 rounded-2xl hover:bg-red-100 disabled:opacity-50">{deleting ? 'Deleting...' : 'Delete Record'}</button>}
        </div>
      </div>

      <EmailComposer isOpen={composerOpen} onClose={() => setComposerOpen(false)} contact={c} onSent={() => { fetchOutreach(); fetchActivity() }} />
    </div>
  )
}
