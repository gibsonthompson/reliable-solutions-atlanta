'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import ThemedSelect from './ThemedSelect'
import {
  normalizeStage, estimateStep, followUpText, jobConfirmText, todayET, addDaysET, prettyDate,
  CLOSE_REASONS, SERVICE_OPTIONS, TIME_OPTIONS,
} from '../../../lib/pipeline'

// Every button in the Estimate -> Job -> Completed flow, and the small windows
// they open. Used on the list, the dashboard and the record page so each step
// works the same everywhere.

const BRAND = '#115997'
const inputCls = 'w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all bg-white'
const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')
export const hasRealPhone = (c) => digits(c?.phone).length === 10 && !/^0+$/.test(digits(c?.phone))

export function textHref(c, text) {
  const q = new URLSearchParams({ to: digits(c.phone), name: c.name || '' })
  if (text) q.set('text', text)
  if (c.id && normalizeStage(c.status) === 'estimate') q.set('estimate', c.id)
  return '/admin/messaging?' + q.toString()
}

async function act(user, payload) {
  const r = await fetch('/api/admin/estimates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' },
    body: JSON.stringify(payload),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Could not save')
  return d
}

const Icon = ({ d, className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} /></svg>
)
const I = {
  text: 'M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z',
  check: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  job: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  done: 'M5 13l4 4L19 7',
  star: 'M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z',
  calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  money: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  x: 'M6 18L18 6M6 6l12 12',
  undo: 'M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6',
  clock: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
}

function Sheet({ title, sub, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[88vh] overflow-y-auto animate-[fadeUp_0.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="w-8 h-1 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="text-lg font-bold text-gray-900">{title}</h3>{sub && <p className="text-xs text-gray-400 mt-0.5 truncate">{sub}</p>}</div>
            <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600 p-1 -mr-1"><Icon d={I.x} className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="p-5 space-y-4">{children}</div>
        {footer && <div className="px-5 pb-5 pt-1">{footer}</div>}
      </div>
    </div>
  )
}

function Choice({ on, onClick, children, tone = 'blue' }) {
  const tones = {
    blue: on ? 'border-[#115997] bg-[#115997]/[0.06] text-[#115997]' : 'border-gray-200 text-gray-700 hover:bg-gray-50',
    red: on ? 'border-red-300 bg-red-50 text-red-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50',
    green: on ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50',
  }
  return <button type="button" onClick={onClick} className={'px-3 py-2.5 rounded-xl border text-sm font-semibold text-left transition-all active:scale-[0.98] ' + tones[tone]}>{children}</button>
}

function PrimaryBtn({ onClick, disabled, children, color = BRAND }) {
  return <button onClick={onClick} disabled={disabled} className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-40 shadow-sm transition-all active:scale-[0.99]" style={{ backgroundColor: color }}>{children}</button>
}

function DateChips({ value, onChange }) {
  const chips = [['Tomorrow', 1], ['3 Days', 3], ['1 Week', 7], ['2 Weeks', 14]]
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5">
        {chips.map(([label, n]) => {
          const d = addDaysET(n)
          return <button key={label} type="button" onClick={() => onChange(d)} className={'py-2 rounded-lg text-xs font-semibold border transition-colors ' + (value === d ? 'border-[#115997] bg-[#115997]/[0.06] text-[#115997]' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>{label}</button>
        })}
      </div>
      <input type="date" value={value || ''} min={todayET()} onChange={(e) => onChange(e.target.value)} className={inputCls} />
    </div>
  )
}

// ---------------- Log a follow-up ----------------
function FollowUpSheet({ record, user, onClose, onDone, openConvert }) {
  const [method, setMethod] = useState(null)
  const [outcome, setOutcome] = useState(null)
  const [date, setDate] = useState(addDaysET(3))
  const [inspDate, setInspDate] = useState('')
  const [inspTime, setInspTime] = useState('')
  const [amount, setAmount] = useState(record.quoted_amount || '')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const quick = async (m) => {
    setSaving(true); setErr('')
    try { const d = await act(user, { action: 'follow_up', id: record.id, method: m, note }); onDone(d.data, `Logged. Next follow-up ${prettyDate(d.next_follow_up)}`) }
    catch (e) { setErr(e.message); setSaving(false) }
  }

  const saveTalked = async () => {
    setSaving(true); setErr('')
    try {
      if (outcome === 'yes') {
        await act(user, { action: 'follow_up', id: record.id, method: 'talked', note })
        onClose(); openConvert(); return
      }
      if (outcome === 'no') {
        const d = await act(user, { action: 'lost', id: record.id, reason: reason || 'Other' })
        onDone(d.data, 'Marked lost'); return
      }
      const first = await act(user, { action: 'follow_up', id: record.id, method: 'talked', note, next_follow_up: (outcome === 'later' || outcome === 'thinking') ? date : undefined })
      let d = first
      if (outcome === 'inspection') d = await act(user, { action: 'book_inspection', id: record.id, scheduled_date: inspDate, scheduled_time: inspTime })
      if (outcome === 'quote') d = await act(user, { action: 'quote', id: record.id, quoted_amount: amount })
      onDone(d.data, `Saved. Next follow-up ${prettyDate(d.data.next_follow_up)}`)
    } catch (e) { setErr(e.message); setSaving(false) }
  }

  const ready = outcome === 'inspection' ? !!inspDate : outcome === 'quote' ? Number(String(amount).replace(/[^0-9.]/g, '')) > 0 : outcome === 'no' ? !!reason : !!outcome

  return (
    <Sheet title="Log Follow-Up" sub={`${record.name} · try ${(record.followup_count || 0) + 1}`} onClose={onClose}
      footer={method === 'talked' ? <PrimaryBtn onClick={saveTalked} disabled={!ready || saving}>{saving ? 'Saving...' : outcome === 'yes' ? 'Next: Job Details' : 'Save'}</PrimaryBtn> : null}>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">What Happened?</p>
        <div className="grid grid-cols-2 gap-2">
          <Choice onClick={() => quick('text')}>Sent A Text</Choice>
          <Choice onClick={() => quick('call_no_answer')}>Called, No Answer</Choice>
          <Choice onClick={() => quick('voicemail')}>Left A Voicemail</Choice>
          <Choice on={method === 'talked'} onClick={() => setMethod('talked')} tone="green">Talked To Them</Choice>
        </div>
        {method !== 'talked' && <p className="text-[11px] text-gray-400 mt-2">One tap saves it and sets the next follow-up for you.</p>}
      </div>

      {method === 'talked' && (
        <div className="space-y-3 animate-[fadeUp_0.2s_ease-out]">
          <p className="text-xs font-semibold text-gray-500">How Did It Go?</p>
          <div className="grid grid-cols-2 gap-2">
            <Choice on={outcome === 'inspection'} onClick={() => setOutcome('inspection')}>Booked Inspection</Choice>
            <Choice on={outcome === 'quote'} onClick={() => setOutcome('quote')}>Gave A Quote</Choice>
            <Choice on={outcome === 'thinking'} onClick={() => setOutcome('thinking')}>Thinking It Over</Choice>
            <Choice on={outcome === 'later'} onClick={() => setOutcome('later')}>Call Back Later</Choice>
            <Choice on={outcome === 'yes'} onClick={() => setOutcome('yes')} tone="green">They Said Yes</Choice>
            <Choice on={outcome === 'no'} onClick={() => setOutcome('no')} tone="red">Not Interested</Choice>
          </div>
          {outcome === 'inspection' && (
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={inspDate} min={todayET()} onChange={(e) => setInspDate(e.target.value)} className={inputCls} />
              <ThemedSelect value={inspTime} onChange={setInspTime} placeholder="Time" options={TIME_OPTIONS} />
            </div>
          )}
          {outcome === 'quote' && (
            <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Quote amount" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
          )}
          {(outcome === 'thinking' || outcome === 'later') && (<div><p className="text-xs font-semibold text-gray-500 mb-1.5">Follow Up Again On</p><DateChips value={date} onChange={setDate} /></div>)}
          {outcome === 'no' && (
            <div className="grid grid-cols-2 gap-2">{CLOSE_REASONS.map(r => <Choice key={r} on={reason === r} onClick={() => setReason(r)} tone="red">{r}</Choice>)}</div>
          )}
        </div>
      )}

      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (optional)" style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} />
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- Convert to job ----------------
function ConvertSheet({ record, user, onClose, onDone }) {
  const [date, setDate] = useState(record.job_date || '')
  const [time, setTime] = useState(record.job_time || '')
  const [amount, setAmount] = useState(record.job_amount || record.quoted_amount || '')
  const [crewUsers, setCrewUsers] = useState([])
  const [crew, setCrew] = useState([])
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { fetch('/api/admin/users').then(r => r.json()).then(d => setCrewUsers((d.users || []).filter(u => u.is_active))).catch(() => {}) }, [])
  const toggle = (id) => setCrew(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]))
  const save = async () => {
    setSaving(true); setErr('')
    try {
      const d = await act(user, { action: 'convert_to_job', id: record.id, job_date: date || null, job_time: time || null, job_amount: amount, crew: crew.map(user_id => ({ user_id, role: 'crew' })) })
      onDone(d.data, date ? `Job booked for ${prettyDate(date)}` : 'Moved to Jobs')
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title="Convert To Job" sub={`${record.name}${record.service_type ? ' · ' + record.service_type : ''}`} onClose={onClose}
      footer={<PrimaryBtn onClick={save} disabled={saving} color="#7c3aed">{saving ? 'Saving...' : 'Book The Job'}</PrimaryBtn>}>
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-xs font-semibold text-gray-500 mb-1.5">Job Date</p><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></div>
        <div><p className="text-xs font-semibold text-gray-500 mb-1.5">Arrival</p><ThemedSelect value={time} onChange={setTime} placeholder="Time" options={TIME_OPTIONS} /></div>
      </div>
      <div><p className="text-xs font-semibold text-gray-500 mb-1.5">Job Price</p><div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div></div>
      {crewUsers.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-1.5">Crew (optional)</p>
          <div className="flex flex-wrap gap-1.5">
            {crewUsers.map(u => (
              <button key={u.id} type="button" onClick={() => toggle(u.id)} className={'flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-xs font-semibold transition-colors ' + (crew.includes(u.id) ? 'border-violet-300 bg-violet-50 text-violet-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                <span className="w-5 h-5 rounded-full text-white text-[9px] font-bold flex items-center justify-center" style={{ backgroundColor: u.color || BRAND }}>{u.name?.charAt(0)}</span>{u.name?.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="text-[11px] text-gray-400">The job goes on the Schedule and Calendar. You can leave the date empty and set it later.</p>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- Job completed (+ review text) ----------------
function CompleteSheet({ record, user, canMessage, onClose, onDone }) {
  const [stage, setStage] = useState('confirm')
  const [prospectId, setProspectId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [updated, setUpdated] = useState(null)
  const complete = async () => {
    setSaving(true); setErr('')
    try { const d = await act(user, { action: 'complete', id: record.id }); setUpdated(d.data); setProspectId(d.prospect_id); setStage('review') }
    catch (e) { setErr(e.message) } finally { setSaving(false) }
  }
  const sendReview = async () => {
    setSaving(true); setErr('')
    try {
      const headers = { 'Content-Type': 'application/json', 'x-admin-user-id': user.id }
      const s = await fetch('/api/admin/reviews', { headers }).then(r => r.json())
      const r = await fetch('/api/admin/reviews/send', { method: 'POST', headers, body: JSON.stringify({ prospect_ids: [prospectId], message_template: s.settings?.message_template, review_link: s.settings?.review_link }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Review text did not send')
      const res = (d.results || [])[0]
      if (res && res.status && res.status !== 'sent') throw new Error(res.error || res.reason || 'Not sent: ' + res.status)
      setMsg('Review text sent')
      setTimeout(() => onDone(updated, 'Job completed, review text sent'), 900)
    } catch (e) { setErr(e.message) } finally { setSaving(false) }
  }
  if (stage === 'review') {
    return (
      <Sheet title="Job Completed" sub={record.name} onClose={() => onDone(updated, 'Job completed')}
        footer={<div className="space-y-2">
          {canMessage && prospectId && hasRealPhone(record) && <PrimaryBtn onClick={sendReview} disabled={saving || !!msg} color="#d97706">{msg || (saving ? 'Sending...' : 'Send Google Review Text')}</PrimaryBtn>}
          <button onClick={() => onDone(updated, 'Job completed')} className="w-full py-3 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200">{msg ? 'Done' : 'Not Now'}</button>
        </div>}>
        <div className="rounded-xl bg-emerald-50 p-4 flex items-start gap-3"><Icon d={I.check} className="w-5 h-5 text-emerald-600 flex-shrink-0" /><p className="text-sm text-emerald-800">Marked completed and saved as a past customer, so they show up in Reviews.</p></div>
        {!hasRealPhone(record) && <p className="text-sm text-gray-500">There is no phone number on this record, so a review text cannot go out.</p>}
        {err && <p className="text-sm text-red-600">{err}</p>}
      </Sheet>
    )
  }
  return (
    <Sheet title="Mark Job Completed?" sub={record.name} onClose={onClose}
      footer={<PrimaryBtn onClick={complete} disabled={saving} color="#059669">{saving ? 'Saving...' : 'Yes, Job Is Done'}</PrimaryBtn>}>
      <p className="text-sm text-gray-600">This closes the job on the schedule. Next you can send them the Google review text.</p>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- Small single-purpose sheets ----------------
function SimpleSheet({ kind, record, user, onClose, onDone }) {
  const [date, setDate] = useState(kind === 'snooze' ? (record.next_follow_up && record.next_follow_up >= todayET() ? record.next_follow_up : addDaysET(1)) : kind === 'job_date' ? (record.job_date || '') : (record.scheduled_date || ''))
  const [time, setTime] = useState(kind === 'job_date' ? (record.job_time || '') : (record.scheduled_time || ''))
  const [amount, setAmount] = useState(kind === 'job_date' ? (record.job_amount || '') : (record.quoted_amount || ''))
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const conf = {
    snooze: { title: 'Next Follow-Up', btn: 'Save Date', ok: !!date, payload: { action: 'snooze', next_follow_up: date }, done: (d) => `Next follow-up ${prettyDate(d.next_follow_up)}` },
    inspection: { title: 'Book Inspection', btn: 'Save Inspection', ok: !!date, payload: { action: 'book_inspection', scheduled_date: date, scheduled_time: time }, done: () => `Inspection set for ${prettyDate(date)}` },
    quote: { title: 'Add Quote', btn: 'Save Quote', ok: Number(String(amount).replace(/[^0-9.]/g, '')) > 0, payload: { action: 'quote', quoted_amount: amount }, done: () => 'Quote saved. Follow-up in 2 days' },
    job_date: { title: 'Job Date And Price', btn: 'Save', ok: true, payload: { action: 'update_job', job_date: date || null, job_time: time, job_amount: amount }, done: () => 'Job updated' },
    lost: { title: 'Why Did It Not Go Ahead?', btn: 'Mark Lost', ok: !!reason, payload: { action: 'lost', reason }, done: () => 'Marked lost', color: '#dc2626' },
    reopen: { title: 'Reopen As An Estimate?', btn: 'Reopen', ok: true, payload: { action: 'reopen' }, done: () => 'Reopened, follow-up due today' },
  }[kind]
  const save = async () => {
    setSaving(true); setErr('')
    try { const d = await act(user, { ...conf.payload, id: record.id }); onDone(d.data, conf.done(d.data)) }
    catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title={conf.title} sub={record.name} onClose={onClose} footer={<PrimaryBtn onClick={save} disabled={!conf.ok || saving} color={conf.color}>{saving ? 'Saving...' : conf.btn}</PrimaryBtn>}>
      {kind === 'snooze' && <DateChips value={date} onChange={setDate} />}
      {(kind === 'inspection' || kind === 'job_date') && (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          <ThemedSelect value={time} onChange={setTime} placeholder="Time" options={TIME_OPTIONS} />
        </div>
      )}
      {(kind === 'quote' || kind === 'job_date') && (
        <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={kind === 'quote' ? 'Quote amount' : 'Job price'} style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
      )}
      {kind === 'quote' && <p className="text-[11px] text-gray-400">A follow-up is set for 2 days from now so the quote does not go quiet.</p>}
      {kind === 'lost' && <div className="grid grid-cols-2 gap-2">{CLOSE_REASONS.map(r => <Choice key={r} on={reason === r} onClick={() => setReason(r)} tone="red">{r}</Choice>)}</div>}
      {kind === 'reopen' && <p className="text-sm text-gray-600">It goes back to the open estimates with a follow-up due today.</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- New estimate ----------------
export function NewEstimateSheet({ user, onClose, onDone }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', service_type: '', notes: '' })
  const [where, setWhere] = useState('needs_inspection')
  const [inspDate, setInspDate] = useState('')
  const [inspTime, setInspTime] = useState('')
  const [amount, setAmount] = useState('')
  const [missed, setMissed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }))
  const ok = f.name.trim() && (where !== 'inspection' || inspDate) && (where !== 'quoted' || Number(String(amount).replace(/[^0-9.]/g, '')) > 0)
  const save = async () => {
    setSaving(true); setErr('')
    try {
      const d = await act(user, {
        action: 'create', ...f,
        scheduled_date: where === 'inspection' ? inspDate : null,
        scheduled_time: where === 'inspection' ? inspTime : null,
        quoted_amount: where === 'quoted' ? amount : null,
        next_follow_up: where === 'inspection' && inspDate ? addDaysET(1, inspDate) : todayET(),
        tags: missed ? ['needs_follow_up'] : [],
      })
      onDone(d.data, 'Estimate added')
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title="New Estimate" sub="Someone who wants a price" onClose={onClose} footer={<PrimaryBtn onClick={save} disabled={!ok || saving}>{saving ? 'Saving...' : 'Add Estimate'}</PrimaryBtn>}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input value={f.name} onChange={set('name')} placeholder="Name *" autoFocus style={{ fontSize: '16px' }} className={inputCls} />
        <input value={f.phone} onChange={set('phone')} placeholder="Phone" type="tel" style={{ fontSize: '16px' }} className={inputCls} />
        <input value={f.email} onChange={set('email')} placeholder="Email" type="email" style={{ fontSize: '16px' }} className={inputCls} />
        <ThemedSelect value={f.service_type} onChange={(v) => setF(p => ({ ...p, service_type: v }))} placeholder="Service" options={SERVICE_OPTIONS.map(s => ({ value: s, label: s }))} />
        <input value={f.address} onChange={set('address')} placeholder="Property address" autoComplete="street-address" style={{ fontSize: '16px' }} className={inputCls + ' sm:col-span-2'} />
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">Where Are They At?</p>
        <div className="grid grid-cols-3 gap-2">
          <Choice on={where === 'needs_inspection'} onClick={() => setWhere('needs_inspection')}>Needs Inspection</Choice>
          <Choice on={where === 'inspection'} onClick={() => setWhere('inspection')}>Inspection Booked</Choice>
          <Choice on={where === 'quoted'} onClick={() => setWhere('quoted')}>Already Quoted</Choice>
        </div>
      </div>
      {where === 'inspection' && (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={inspDate} onChange={(e) => setInspDate(e.target.value)} className={inputCls} />
          <ThemedSelect value={inspTime} onChange={setInspTime} placeholder="Time" options={TIME_OPTIONS} />
        </div>
      )}
      {where === 'quoted' && (
        <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Quote amount" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
      )}
      <button type="button" onClick={() => setMissed(m => !m)} className={'w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors ' + (missed ? 'border-red-200 bg-red-50' : 'border-gray-200 hover:bg-gray-50')}>
        <span className={'w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ' + (missed ? 'bg-red-500 border-red-500 text-white' : 'border-gray-300')}>{missed && <Icon d={I.done} className="w-3 h-3" />}</span>
        <span className="text-sm"><span className="font-semibold text-gray-800">Missed Follow-Up</span><span className="block text-xs text-gray-500">An older estimate nobody followed up on</span></span>
      </button>
      <textarea value={f.notes} onChange={set('notes')} rows={2} placeholder="Notes (optional)" style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} />
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- The buttons ----------------
// compact: the row version for lists (fewest buttons that cover the next step).
export default function EstimateFlow({ record, user, canMessage = true, onChanged, compact = false, className = '' }) {
  const [sheet, setSheet] = useState(null)
  const stage = normalizeStage(record.status)
  const done = (data, msg) => { setSheet(null); onChanged?.(data, msg) }
  const phone = hasRealPhone(record)

  const btn = 'flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all active:scale-[0.97] ' + (compact ? 'h-9 px-3 text-xs' : 'py-3 px-4 text-sm')
  const textBtn = phone && canMessage
    ? <Link href={textHref(record, stage === 'job' ? jobConfirmText(record) : stage === 'estimate' ? followUpText(record) : '')} onClick={(e) => e.stopPropagation()} className={btn + ' bg-violet-50 text-violet-700 hover:bg-violet-100'}><Icon d={I.text} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Text</Link>
    : null
  const callBtn = phone && !compact
    ? <a href={'tel:' + String(record.phone).replace(/\D/g, '')} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />Call</a>
    : null

  let buttons = []
  if (stage === 'estimate') {
    buttons = [
      textBtn,
      <button key="log" onClick={(e) => { e.stopPropagation(); setSheet('follow') }} className={btn + ' bg-[#115997] text-white hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20'}><Icon d={I.check} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Log' : 'Log Follow-Up'}</button>,
      <button key="job" onClick={(e) => { e.stopPropagation(); setSheet('convert') }} className={btn + ' bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}><Icon d={I.job} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Job' : 'Convert To Job'}</button>,
    ]
    if (!compact) buttons.unshift(callBtn)
  } else if (stage === 'job') {
    buttons = [
      compact ? null : callBtn,
      textBtn,
      <button key="date" onClick={(e) => { e.stopPropagation(); setSheet('job_date') }} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d={I.calendar} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Date' : 'Change Date'}</button>,
      <button key="done" onClick={(e) => { e.stopPropagation(); setSheet('complete') }} className={btn + ' bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'}><Icon d={I.done} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Done' : 'Job Completed'}</button>,
    ]
  } else if (stage === 'completed') {
    buttons = [
      compact ? null : callBtn,
      canMessage ? <Link key="rev" href="/admin/reviews" onClick={(e) => e.stopPropagation()} className={btn + ' bg-amber-50 text-amber-700 hover:bg-amber-100'}><Icon d={I.star} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Reviews</Link> : null,
      compact ? null : <button key="re" onClick={() => setSheet('reopen')} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d={I.undo} />Reopen</button>,
    ]
  } else {
    buttons = [<button key="re" onClick={(e) => { e.stopPropagation(); setSheet('reopen') }} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d={I.undo} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Reopen</button>]
  }
  buttons = buttons.filter(Boolean)

  return (
    <>
      <div className={(compact ? 'flex items-center gap-1.5 ' : 'grid gap-2 ' + (buttons.length >= 4 ? 'grid-cols-2 sm:grid-cols-4 ' : buttons.length === 3 ? 'grid-cols-3 ' : buttons.length === 2 ? 'grid-cols-2 ' : 'grid-cols-1 ')) + className} onClick={(e) => compact && e.stopPropagation()}>
        {buttons.map((b, i) => <span key={i} className="contents">{b}</span>)}
      </div>
      {!compact && stage === 'estimate' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          <button onClick={() => setSheet('inspection')} className="py-2.5 rounded-xl text-xs font-semibold bg-cyan-50 text-cyan-700 hover:bg-cyan-100">{record.scheduled_date ? 'Change Inspection' : 'Book Inspection'}</button>
          <button onClick={() => setSheet('quote')} className="py-2.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100">{Number(record.quoted_amount) > 0 ? 'Change Quote' : 'Add Quote'}</button>
          <button onClick={() => setSheet('snooze')} className="py-2.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100">Set Follow-Up Date</button>
          <button onClick={() => setSheet('lost')} className="py-2.5 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200">Mark Lost</button>
        </div>
      )}
      {!compact && stage === 'job' && (
        <div className="mt-2"><button onClick={() => setSheet('lost')} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200">Job Cancelled (Mark Lost)</button></div>
      )}

      {sheet === 'follow' && <FollowUpSheet record={record} user={user} onClose={() => setSheet(null)} onDone={done} openConvert={() => setSheet('convert')} />}
      {sheet === 'convert' && <ConvertSheet record={record} user={user} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === 'complete' && <CompleteSheet record={record} user={user} canMessage={canMessage} onClose={() => setSheet(null)} onDone={done} />}
      {['snooze', 'inspection', 'quote', 'job_date', 'lost', 'reopen'].includes(sheet) && <SimpleSheet kind={sheet} record={record} user={user} onClose={() => setSheet(null)} onDone={done} />}
    </>
  )
}

export { estimateStep }
