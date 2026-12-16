'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import ThemedSelect from './ThemedSelect'
import SlotPicker from './SlotPicker'
import {
  normalizeStage, estimateStep, textTemplatesFor, fillTemplate, THUMBTACK_REVIEW_TEXT, todayET, addDaysET, prettyDate, followUpLabel, daysFromToday, jobDoneBy, needsDoneCheck,
  CLOSE_REASONS, SERVICE_OPTIONS, TIME_OPTIONS,
} from '../../../lib/pipeline'

// Every button in the Estimate -> Job -> Completed flow, and the small windows
// they open. Used on the list, the dashboard and the record page so each step
// works the same everywhere.

const BRAND = '#115997'
const sinceShort = (d) => { const m = Math.floor((Date.now() - new Date(d)) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'; if (m < 1440) return Math.floor(m / 60) + 'h ago'; return Math.floor(m / 1440) + 'd ago' }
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

export function Sheet({ title, sub, onClose, children, footer, wide = false }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={onClose}>
      <div className={'bg-white rounded-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl animate-[popIn_0.18s_ease-out] ' + (wide ? 'max-w-4xl' : 'max-w-md')} onClick={(e) => e.stopPropagation()}>
        <div className="px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h3 className="text-lg font-bold text-gray-900">{title}</h3>{sub && <p className="text-xs text-gray-400 mt-0.5 truncate">{sub}</p>}</div>
            <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600 p-1 -mr-1"><Icon d={I.x} className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="p-5 space-y-4">{children}</div>
        {footer && <div className={'px-5 pb-5 pt-1' + (wide ? ' sticky bottom-0 bg-white pt-3 border-t border-gray-100' : '')}>{footer}</div>}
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

export function PrimaryBtn({ onClick, disabled, children, color = BRAND }) {
  return <button onClick={onClick} disabled={disabled} className="w-full py-3 rounded-xl text-white font-semibold disabled:opacity-40 shadow-sm transition-all active:scale-[0.99]" style={{ backgroundColor: color }}>{children}</button>
}

const FOLLOW_UP_QUICK = [['Tomorrow', 1], ['3 Days', 3], ['1 Week', 7], ['2 Weeks', 14]]
function DateChips({ value, onChange }) {
  return <SlotPicker date={value} onDate={onChange} dateOnly showBookings={false} quickDays={FOLLOW_UP_QUICK} />
}

// ---------------- Log a follow-up ----------------
function FollowUpSheet({ record, user, onClose, onDone, openConvert, fromCall = false, onMissed }) {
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
    try {
      if (m === 'wrong_number') { const d = await act(user, { action: 'lost', id: record.id, reason: 'Wrong number' }); onDone(d.data, 'Marked lost: wrong number'); return }
      const d = await act(user, { action: 'follow_up', id: record.id, method: m, note })
      const msg = `Saved. Next check-in ${prettyDate(d.next_follow_up)}`
      if (fromCall && onMissed && (m === 'call_no_answer' || m === 'voicemail')) { onMissed(d.data, msg); return }
      onDone(d.data, msg)
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  const notCalled = async () => {
    setSaving(true); setErr('')
    try { const d = await act(user, { action: 'call_cancelled', id: record.id }); onDone(d.data, null) }
    catch (e) { setErr(e.message); setSaving(false) }
  }

  const saveTalked = async () => {
    setSaving(true); setErr('')
    try {
      if (outcome === 'yes') {
        await act(user, { action: 'follow_up', id: record.id, method: 'talked', note })
        if (fromCall) { openConvert(); return }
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
      onDone(d.data, `Saved. Next check-in ${prettyDate(d.data.next_follow_up)}`)
    } catch (e) { setErr(e.message); setSaving(false) }
  }

  const ready = outcome === 'inspection' ? !!inspDate : outcome === 'quote' ? Number(String(amount).replace(/[^0-9.]/g, '')) > 0 : outcome === 'no' ? !!reason : !!outcome

  return (
    <Sheet title={fromCall ? 'How Did The Call Go?' : 'I Reached Out'} sub={`${record.name} · ${fromCall ? 'call' : 'try'} ${(record.followup_count || 0) + 1}`} onClose={onClose}
      footer={method === 'talked' ? <PrimaryBtn onClick={saveTalked} disabled={!ready || saving}>{saving ? 'Saving...' : outcome === 'yes' ? 'Next: Job Details' : 'Save'}</PrimaryBtn> : null}>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">What Happened?</p>
        {fromCall ? (
          <div className="grid grid-cols-2 gap-2">
            <Choice on={method === 'talked'} onClick={() => setMethod('talked')} tone="green">Talked To Them</Choice>
            <Choice onClick={() => quick('call_no_answer')}>No Answer</Choice>
            <Choice onClick={() => quick('voicemail')}>Left A Voicemail</Choice>
            <Choice onClick={() => quick('wrong_number')} tone="red">Wrong Number</Choice>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Choice onClick={() => quick('text')}>Sent A Text</Choice>
            <Choice onClick={() => quick('call_no_answer')}>Called, No Answer</Choice>
            <Choice onClick={() => quick('voicemail')}>Left A Voicemail</Choice>
            <Choice on={method === 'talked'} onClick={() => setMethod('talked')} tone="green">Talked To Them</Choice>
          </div>
        )}
        {method !== 'talked' && <p className="text-[11px] text-gray-400 mt-2">{fromCall ? 'No answer or voicemail saves it, picks the next check-in day, then offers a quick text.' : 'One tap saves it and picks the next check-in day for you.'}</p>}
      </div>

      {method === 'talked' && (
        <div className="space-y-3 animate-[fadeUp_0.2s_ease-out]">
          <p className="text-xs font-semibold text-gray-500">How Did It Go?</p>
          <div className="grid grid-cols-2 gap-2">
            <Choice on={outcome === 'inspection'} onClick={() => setOutcome('inspection')}>{fromCall ? 'Scheduled Estimate' : 'Booked Inspection'}</Choice>
            {!fromCall && <Choice on={outcome === 'quote'} onClick={() => setOutcome('quote')}>Gave A Quote</Choice>}
            <Choice on={outcome === 'thinking'} onClick={() => setOutcome('thinking')}>Thinking It Over</Choice>
            <Choice on={outcome === 'later'} onClick={() => setOutcome('later')}>Call Back Later</Choice>
            {!fromCall && <Choice on={outcome === 'yes'} onClick={() => setOutcome('yes')} tone="green">They Said Yes</Choice>}
            <Choice on={outcome === 'no'} onClick={() => setOutcome('no')} tone="red">Not Interested</Choice>
          </div>
          {outcome === 'inspection' && <SlotPicker date={inspDate} time={inspTime} onDate={setInspDate} onTime={setInspTime} excludeId={record.id} />}
          {outcome === 'quote' && (
            <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Quote amount" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
          )}
          {(outcome === 'thinking' || outcome === 'later') && (<div><p className="text-xs font-semibold text-gray-500 mb-1.5">Check In Again On</p><DateChips value={date} onChange={setDate} /></div>)}
          {outcome === 'no' && (
            <div className="grid grid-cols-2 gap-2">{CLOSE_REASONS.map(r => <Choice key={r} on={reason === r} onClick={() => setReason(r)} tone="red">{r}</Choice>)}</div>
          )}
        </div>
      )}

      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (optional)" style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      {fromCall && <button type="button" onClick={notCalled} disabled={saving} className="w-full text-center text-xs font-semibold text-gray-400 hover:text-gray-600 py-1">I Didn&apos;t Call After All</button>}
    </Sheet>
  )
}

// ---------------- After a call ----------------
// Tapping Call logs the dial and opens this right away, so it is waiting on
// screen when the call ends. Open estimates get the full follow-up choices
// (booked, quote, no answer...); jobs and past customers get a short version.
function CallLogSheet({ record, user, onClose, onDone }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const save = async (outcome) => {
    setSaving(true); setErr('')
    try {
      const d = outcome === 'none'
        ? await act(user, { action: 'call_cancelled', id: record.id })
        : await act(user, { action: 'call_logged', id: record.id, outcome, note })
      onDone(d.data, outcome === 'none' ? null : 'Call logged')
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title="How Did The Call Go?" sub={record.name} onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        <Choice onClick={() => save('talked')} tone="green">Talked To Them</Choice>
        <Choice onClick={() => save('call_no_answer')}>No Answer</Choice>
        <Choice onClick={() => save('voicemail')}>Left A Voicemail</Choice>
        <Choice onClick={() => save('none')}>Didn&apos;t Call</Choice>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (optional, type it before tapping)" style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} disabled={saving} />
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

export function CallResultSheet({ record, user, canMessage = true, onClose, onChanged }) {
  const [step, setStep] = useState('result')
  const [rec, setRec] = useState(record)
  const finish = (data, msg) => { onChanged?.(data, msg); onClose() }
  if (step === 'text') return <TextSheet record={rec} user={user} canMessage={canMessage} startWith="missed_call" countDefault={false} onClose={onClose} onDone={finish} />
  if (step === 'convert') return <ConvertSheet record={rec} user={user} onClose={onClose} onDone={finish} />
  if (normalizeStage(record.status) !== 'estimate') return <CallLogSheet record={record} user={user} onClose={onClose} onDone={finish} />
  return (
    <FollowUpSheet record={record} user={user} fromCall onClose={onClose} onDone={finish}
      openConvert={() => setStep('convert')}
      onMissed={(data, msg) => {
        onChanged?.(data, msg)
        if (data) setRec(r => ({ ...r, ...data }))
        if (canMessage && hasRealPhone(record)) setStep('text'); else onClose()
      }} />
  )
}

// Thumbtack review ask: copies the message, opens that customer's Thumbtack
// chat, and clears the "Ask Thumbtack Review" reminder. One tap.
export function askThumbtackReview(record, user, onChanged) {
  const text = fillTemplate(THUMBTACK_REVIEW_TEXT, record)
  try { navigator.clipboard?.writeText(text) } catch {}
  if (record.external_url) window.open(record.external_url, '_blank', 'noopener')
  return act(user, { action: 'thumbtack_review_asked', id: record.id })
    .then(d => { onChanged?.(d.data, 'Review message copied. Paste it in the Thumbtack chat and set the job to Done there.'); return d })
    .catch(() => {})
}

// Call button behavior anywhere: log the dial, then the result window waits.
export function useCall({ record, user, canMessage = true, onChanged }) {
  const [open, setOpen] = useState(false)
  const start = () => {
    if (!record?.id) return
    act(user, { action: 'call_started', id: record.id }).then(d => onChanged?.(d.data)).catch(() => {})
    setTimeout(() => setOpen(true), 600)
  }
  const sheet = open && record ? <CallResultSheet record={record} user={user} canMessage={canMessage} onClose={() => setOpen(false)} onChanged={onChanged} /> : null
  return { start, sheet, openResult: () => setOpen(true) }
}

// A tel: link that does the above. With only a phone (Inbox), it finds the
// contact first; if there is none it is a plain call.
export function CallLink({ record, phone, user, canMessage = true, onChanged, className, style, children, ariaLabel }) {
  const [found, setFound] = useState(null)
  const target = record || found
  const call = useCall({ record: target, user, canMessage, onChanged: (d, m) => { if (!record && d) setFound(f => ({ ...f, ...d })); onChanged?.(d, m) } })
  const number = String((record?.phone) || phone || '').replace(/\D/g, '')
  const onClick = (e) => {
    e.stopPropagation()
    if (record) { call.start(); return }
    if (!number) return
    fetch('/api/admin/estimates', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' }, body: JSON.stringify({ action: 'find_by_phone', phone: number }) })
      .then(r => r.json()).then(d => {
        if (!d?.data) return
        setFound(d.data)
        act(user, { action: 'call_started', id: d.data.id }).catch(() => {})
        setTimeout(() => call.openResult(), 600)
      }).catch(() => {})
  }
  return (
    <>
      <a href={'tel:' + number} onClick={onClick} className={className} style={style} aria-label={ariaLabel}>{children}</a>
      {call.sheet && <span className="contents" onClick={(e) => e.stopPropagation()}>{call.sheet}</span>}
    </>
  )
}

// ---------------- Text window ----------------
// Nothing goes out until Send is tapped. Picks the message that fits where the
// record is, lets you edit it, then sends from RSA's number (same thread as the
// Inbox). On an open estimate it also counts as a follow-up try.
const segments = (t) => { const l = (t || '').length; return l === 0 ? 0 : l <= 160 ? 1 : Math.ceil(l / 153) }

export function TextSheet({ record, user, canMessage = true, onClose, onDone, startWith, countDefault }) {
  const situational = textTemplatesFor(record)
  const first = (startWith && situational.find(t => t.key === startWith)) || situational[0]
  const [saved, setSaved] = useState([])
  const [pick, setPick] = useState(first?.key || 'blank')
  const [body, setBody] = useState(first?.body || '')
  const [countFollowUp, setCountFollowUp] = useState(countDefault ?? !!first?.followUp)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)
  const [err, setErr] = useState('')
  const isEstimate = normalizeStage(record.status) === 'estimate'
  const phone = digits(record.phone)

  useEffect(() => {
    fetch('/api/admin/messaging/templates').then(r => r.json())
      .then(d => setSaved((d.templates || []).filter(t => t.category !== 'crew').map(t => ({ key: 'saved-' + t.id, label: t.name, body: fillTemplate(t.body, record), followUp: false }))))
      .catch(() => {})
  }, [record.name, record.scope_of_work, record.service_type])

  const all = [...situational, ...saved, { key: 'blank', label: 'Blank', body: '', followUp: false }]
  const choose = (t) => { setPick(t.key); setBody(t.body); setCountFollowUp(isEstimate && (t.followUp || countFollowUp)) }

  const send = async () => {
    const text = body.trim()
    if (!text) return
    setSending(true); setErr('')
    try {
      const headers = { 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' }
      const key = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now())
      const r = await fetch('/api/admin/inbox/send', { method: 'POST', headers, body: JSON.stringify({ to: '+1' + phone, body: text, client_key: key }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.type === 'opted_out' ? 'This person opted out of texts (replied STOP).' : (d.error || 'Text did not send'))
      let updated = null; let msg = 'Text sent'
      try {
        const l = await act(user, { action: 'text_sent', id: record.id, body: text, follow_up: isEstimate && countFollowUp })
        updated = l.data
        if (isEstimate && countFollowUp && l.next_follow_up) msg = `Text sent. Next follow-up ${prettyDate(l.next_follow_up)}`
      } catch {}
      setSent({ updated, msg })
    } catch (e) { setErr(e.message) } finally { setSending(false) }
  }

  const inboxHref = '/admin/messaging?' + new URLSearchParams({ to: phone, name: record.name || '' }).toString()

  if (sent) {
    return (
      <Sheet title="Text Sent" sub={record.name} onClose={() => onDone(sent.updated, sent.msg)}
        footer={<div className="grid grid-cols-2 gap-2">
          <Link href={inboxHref} className="py-3 rounded-xl bg-violet-50 text-violet-700 font-semibold text-center hover:bg-violet-100">Open Conversation</Link>
          <button onClick={() => onDone(sent.updated, sent.msg)} className="py-3 rounded-xl text-white font-semibold" style={{ backgroundColor: BRAND }}>Done</button>
        </div>}>
        <div className="rounded-xl bg-emerald-50 p-4 flex items-start gap-3"><Icon d={I.check} className="w-5 h-5 text-emerald-600 flex-shrink-0" /><p className="text-sm text-emerald-800">{sent.msg}. Their reply shows up in the Inbox.</p></div>
        <p className="text-sm text-gray-700 bg-[#F5F6F8] rounded-xl p-3 whitespace-pre-wrap">{body.trim()}</p>
      </Sheet>
    )
  }

  return (
    <Sheet title={'Text ' + (String(record.name || '').split(/\s+/)[0] || 'Customer')} sub={formatPhoneShort(phone)} onClose={onClose}
      footer={canMessage
        ? <PrimaryBtn onClick={send} disabled={!body.trim() || sending} color="#7c3aed">{sending ? 'Sending...' : 'Send Text'}</PrimaryBtn>
        : <a href={'sms:' + phone + '?&body=' + encodeURIComponent(body)} className="block w-full py-3 rounded-xl text-white font-semibold text-center" style={{ backgroundColor: '#7c3aed' }}>Open In My Phone</a>}>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">Pick A Message</p>
        <div className="flex flex-wrap gap-1.5">
          {all.map(t => (
            <button key={t.key} type="button" onClick={() => choose(t)} className={'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ' + (pick === t.key ? 'border-violet-300 bg-violet-50 text-violet-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>{t.label}</button>
          ))}
        </div>
      </div>
      <div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} placeholder="Write your text..." style={{ fontSize: '16px' }} className={inputCls + ' resize-none leading-relaxed'} />
        <div className="flex items-center justify-between mt-1"><p className="text-[11px] text-gray-400">Edit anything before sending.</p><p className="text-[11px] text-gray-400 tabular-nums">{body.length} chars{segments(body) > 1 ? ` · ${segments(body)} texts` : ''}</p></div>
      </div>
      {isEstimate && (
        <button type="button" onClick={() => setCountFollowUp(v => !v)} className={'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ' + (countFollowUp ? 'border-amber-200 bg-amber-50' : 'border-gray-200 hover:bg-gray-50')}>
          <span className={'w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ' + (countFollowUp ? 'bg-amber-500 border-amber-500 text-white' : 'border-gray-300')}>{countFollowUp && <Icon d={I.done} className="w-3 h-3" />}</span>
          <span className="text-sm"><span className="font-semibold text-gray-800">Count As A Follow-Up</span><span className="block text-xs text-gray-500">Logs try {(record.followup_count || 0) + 1} and sets the next follow-up date</span></span>
        </button>
      )}
      {!canMessage && <p className="text-xs text-gray-500">Your login cannot text from the business number, so this opens your phone's messages with the text filled in.</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

function formatPhoneShort(d) { return d && d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '' }

// ---------------- Review text window ----------------
// Shows the exact text the customer gets (the saved Reviews message with their
// name and the review link filled in), editable, then sends it.
export function ReviewSheet({ record, user, onClose, onDone }) {
  const [info, setInfo] = useState(null)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [sentOk, setSentOk] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    act(user, { action: 'review_info', id: record.id })
      .then(d => { setInfo(d); setBody(fillTemplate(d.message_template, record).replace(/\{link\}/gi, d.review_link || '')) })
      .catch(e => setErr(e.message))
  }, [record.id, record.name, user]) // eslint-disable-line react-hooks/exhaustive-deps

  const hasLink = /https?:\/\/\S+/i.test(body)
  const send = async () => {
    setSending(true); setErr('')
    try {
      const headers = { 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' }
      const r = await fetch('/api/admin/reviews/send', { method: 'POST', headers, body: JSON.stringify({ prospect_ids: [info.prospect_id], message_template: body.trim(), review_link: info.review_link, allow_resend: !!info.last_sent_at }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Review text did not send')
      const res = (d.results || [])[0]
      if (res && res.status !== 'sent') throw new Error(res.reason || 'Not sent')
      let updated = null
      try { const l = await act(user, { action: 'review_sent', id: record.id, body: body.trim() }); updated = l.data } catch {}
      setSentOk(true)
      setTimeout(() => onDone(updated, 'Review text sent'), 900)
    } catch (e) { setErr(e.message) } finally { setSending(false) }
  }

  return (
    <Sheet title="Send Review Text" sub={record.name} onClose={onClose}
      footer={<PrimaryBtn onClick={send} disabled={!info || !hasRealPhone(record) || !body.trim() || !hasLink || sending || sentOk} color="#d97706">{sentOk ? 'Sent' : sending ? 'Sending...' : info?.last_sent_at ? 'Send Again' : 'Send Review Text'}</PrimaryBtn>}>
      {!info && !err && <div className="py-6 flex justify-center"><div className="w-7 h-7 border-[3px] border-amber-500 border-t-transparent rounded-full animate-spin" /></div>}
      {info && !hasRealPhone(record) && <p className="text-sm text-gray-600">There is no phone number on this record. Add one to send a review text.</p>}
      {info && hasRealPhone(record) && (
        <>
          {info.last_sent_at && <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 font-semibold">Already sent them one on {new Date(info.last_sent_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>}
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-1.5">What They Get</p>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} style={{ fontSize: '16px' }} className={inputCls + ' resize-none leading-relaxed'} />
            <div className="flex items-center justify-between mt-1"><p className={'text-[11px] ' + (hasLink ? 'text-gray-400' : 'text-red-600 font-semibold')}>{hasLink ? 'Edit just for this person if you like.' : 'The review link has to stay in the message.'}</p><p className="text-[11px] text-gray-400 tabular-nums">{body.length} chars</p></div>
          </div>
          <Link href="/admin/reviews" className="block text-xs font-semibold text-[#115997] hover:underline">Change the saved message on the Reviews page</Link>
        </>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- When will the work be done ----------------
// Quick lengths from the start day, or any day on the calendar. On that day
// the dashboard asks "is this job done?".
const LENGTHS = [['1 Day', 0], ['2 Days', 1], ['3 Days', 2], ['1 Week', 6]]
const FROM_TODAY = [['Tomorrow', 1], ['2 Days', 2], ['3 Days', 3], ['1 Week', 7]]
function DoneByPicker({ base, value, onChange, lengths = LENGTHS }) {
  const from = base || todayET()
  const [custom, setCustom] = useState(false)
  const quick = lengths.map(([l, n]) => [l, addDaysET(n, from)])
  const isQuick = quick.some(([, d]) => d === value)
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5">
        {quick.map(([l, d]) => (
          <button key={l} type="button" onClick={() => { onChange(d); setCustom(false) }} className={'py-2.5 rounded-xl text-xs font-semibold border transition-colors ' + (value === d && !custom ? 'border-[#115997] bg-[#115997]/10 text-[#115997]' : 'border-gray-200 text-gray-700 hover:bg-gray-50')}>{l}</button>
        ))}
      </div>
      <button type="button" onClick={() => setCustom(v => !v)} className={'w-full py-2 rounded-xl text-xs font-semibold border ' + (custom || (value && !isQuick) ? 'border-[#115997] bg-[#115997]/10 text-[#115997]' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>{value && !isQuick ? 'Done By ' + longDate(value) : 'Pick Another Day'}</button>
      {custom && <SlotPicker date={value || from} onDate={(d) => { onChange(d); setCustom(false) }} dateOnly showBookings={false} />}
      {value && <p className="text-[11px] text-gray-500">On {longDate(value)} the dashboard will ask if this job is done.</p>}
    </div>
  )
}

// ---------------- Convert to job ----------------
function ConvertSheet({ record, user, onClose, onDone }) {
  const [date, setDate] = useState(record.job_date || '')
  const [time, setTime] = useState(record.job_time || '')
  const [end, setEnd] = useState(record.job_end_date || '')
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
      const d = await act(user, { action: 'convert_to_job', id: record.id, job_date: date || null, job_time: time || null, job_end_date: date ? (end || date) : null, job_amount: amount, crew: crew.map(user_id => ({ user_id, role: 'crew' })) })
      onDone(d.data, date ? `Work starts ${prettyDate(date)}` : 'Booked. Set the start date when you know it')
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title="They Said Yes" sub={`${record.name}${record.service_type ? ' · ' + record.service_type : ''}`} onClose={onClose}
      footer={<PrimaryBtn onClick={save} disabled={saving} color="#059669">{saving ? 'Saving...' : 'Book The Work'}</PrimaryBtn>}>
      <div><p className="text-xs font-semibold text-gray-500 mb-1.5">When Does Work Start?</p><SlotPicker date={date} time={time} onDate={(d) => { setDate(d); if (end && end < d) setEnd(d) }} onTime={setTime} excludeId={record.id} /></div>
      {date && <div><p className="text-xs font-semibold text-gray-500 mb-1.5">How Long Will It Take?</p><DoneByPicker base={date} value={end || date} onChange={setEnd} /></div>}
      <div><p className="text-xs font-semibold text-gray-500 mb-1.5">Price (Optional)</p><div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div></div>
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
      <p className="text-[11px] text-gray-400">The work goes on the Schedule and Calendar. No start date yet? Leave it empty and set it later.</p>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- Job completed (+ review text) ----------------
function CompleteSheet({ record, user, canMessage, onClose, onDone }) {
  const [stage, setStage] = useState('confirm')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [updated, setUpdated] = useState(null)
  const complete = async () => {
    setSaving(true); setErr('')
    try { const d = await act(user, { action: 'complete', id: record.id }); setUpdated(d.data); setStage('review') }
    catch (e) { setErr(e.message) } finally { setSaving(false) }
  }
  if (stage === 'preview') {
    return <ReviewSheet record={{ ...record, ...(updated || {}) }} user={user} onClose={() => setStage('review')} onDone={(d) => onDone(d || updated, 'Job completed, review text sent')} />
  }
  if (stage === 'review') {
    const canReview = canMessage && hasRealPhone(record)
    return (
      <Sheet title="Job Completed" sub={record.name} onClose={() => onDone(updated, 'Job completed')}
        footer={<div className={canReview ? 'grid grid-cols-2 gap-2' : ''}>
          <button onClick={() => onDone(updated, 'Job completed')} className="w-full py-3 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200">Not Now</button>
          {canReview && <button onClick={() => setStage('preview')} className="w-full py-3 rounded-xl text-white font-semibold" style={{ backgroundColor: '#d97706' }}>Review Text</button>}
        </div>}>
        <div className="rounded-xl bg-emerald-50 p-4 flex items-start gap-3"><Icon d={I.check} className="w-5 h-5 text-emerald-600 flex-shrink-0" /><p className="text-sm text-emerald-800">Marked completed. Want to ask them for a Google review? You will see the text before it sends.</p></div>
        {!hasRealPhone(record) && <p className="text-sm text-gray-500">There is no phone number on this record, so a review text cannot go out.</p>}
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
  const [end, setEnd] = useState(kind === 'finish' ? '' : (record.job_end_date || record.job_date || ''))
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const conf = {
    snooze: { title: 'Next Check-In', btn: 'Save Date', ok: !!date, payload: { action: 'snooze', next_follow_up: date }, done: (d) => `Next check-in ${prettyDate(d.next_follow_up)}` },
    inspection: { title: record.scheduled_date ? 'Change Estimate Date' : 'Schedule Estimate', btn: 'Save', ok: !!date, payload: { action: 'book_inspection', scheduled_date: date, scheduled_time: time }, done: () => `Estimate set for ${prettyDate(date)}` },
    quote: { title: Number(record.quoted_amount) > 0 ? 'Change Price' : 'Add A Price (Optional)', btn: 'Save Price', ok: Number(String(amount).replace(/[^0-9.]/g, '')) > 0, payload: { action: 'quote', quoted_amount: amount }, done: () => 'Price saved. Check-in in 2 days' },
    job_date: { title: 'Work Dates', btn: 'Save', ok: true, payload: { action: 'update_job', job_date: date || null, job_time: time, job_end_date: date ? (end && end >= date ? end : date) : null, job_amount: amount }, done: () => 'Work dates saved' },
    finish: { title: 'Not Done Yet', btn: 'Save', ok: !!end, payload: { action: 'update_job', job_end_date: end }, done: () => `We will ask again ${prettyDate(end)}` },
    lost: { title: 'Why Did It Not Go Ahead?', btn: 'Not Going Ahead', ok: !!reason, payload: { action: 'lost', reason }, done: () => 'Marked lost', color: '#dc2626' },
    reopen: { title: 'Reopen As An Estimate?', btn: 'Reopen', ok: true, payload: { action: 'reopen' }, done: () => 'Reopened, check-in due today' },
  }[kind]
  const save = async () => {
    setSaving(true); setErr('')
    try { const d = await act(user, { ...conf.payload, id: record.id }); onDone(d.data, conf.done(d.data)) }
    catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <Sheet title={conf.title} sub={record.name} onClose={onClose} footer={<PrimaryBtn onClick={save} disabled={!conf.ok || saving} color={conf.color}>{saving ? 'Saving...' : conf.btn}</PrimaryBtn>}>
      {kind === 'snooze' && <DateChips value={date} onChange={setDate} />}
      {kind === 'inspection' && <SlotPicker date={date} time={time} onDate={setDate} onTime={setTime} excludeId={record.id} />}
      {kind === 'job_date' && <div><p className="text-xs font-semibold text-gray-500 mb-1.5">When Does Work Start?</p><SlotPicker date={date} time={time} onDate={(d) => { setDate(d); if (end && end < d) setEnd(d) }} onTime={setTime} excludeId={record.id} allowPast /></div>}
      {kind === 'job_date' && date && <div><p className="text-xs font-semibold text-gray-500 mb-1.5">How Long Will It Take?</p><DoneByPicker base={date} value={end && end >= date ? end : date} onChange={setEnd} /></div>}
      {kind === 'finish' && <div><p className="text-xs font-semibold text-gray-500 mb-1.5">When Should It Be Done Now?</p><DoneByPicker value={end} onChange={setEnd} lengths={FROM_TODAY} /></div>}
      {kind === 'job_date' && <p className="text-xs font-semibold text-gray-500">Price (Optional)</p>}
      {(kind === 'quote' || kind === 'job_date') && (
        <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={kind === 'quote' ? 'Price you gave them' : 'Job price'} style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
      )}
      {kind === 'quote' && <p className="text-[11px] text-gray-400">We will remind you to check in 2 days from now so the price does not go quiet.</p>}
      {kind === 'lost' && <div className="grid grid-cols-2 gap-2">{CLOSE_REASONS.map(r => <Choice key={r} on={reason === r} onClick={() => setReason(r)} tone="red">{r}</Choice>)}</div>}
      {kind === 'reopen' && <p className="text-sm text-gray-600">It goes back to the open estimates with a check-in due today.</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- New estimate ----------------
// Built for the moment someone wants a price: who they are, then the one
// thing that decides what happens next (do we still need to see the job, or
// did we already give a price).
export function NewEstimateSheet({ user, onClose, onDone }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', service_type: '', scope_of_work: '', notes: '' })
  const [step, setStep] = useState('inspection') // inspection | quoted
  const [inspDate, setInspDate] = useState('')
  const [inspTime, setInspTime] = useState('')
  const [amount, setAmount] = useState('')
  const [justCalled, setJustCalled] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }))
  const ok = !!f.name.trim()
  const save = async () => {
    setSaving(true); setErr('')
    try {
      const booked = step === 'inspection' && !!inspDate
      const d = await act(user, {
        action: 'create', ...f, scope_of_work: step === 'quoted' ? f.scope_of_work : '',
        scheduled_date: booked ? inspDate : null,
        scheduled_time: booked ? inspTime : null,
        quoted_amount: step === 'quoted' ? amount : null,
        // Booked: check in the day after the inspection. Otherwise: today, so it gets handled.
        next_follow_up: booked ? addDaysET(1, inspDate) : step === 'quoted' ? addDaysET(2) : todayET(),
        just_called: justCalled,
      })
      onDone(d.data, booked ? `Inspection booked for ${prettyDate(inspDate)}` : 'Estimate added')
    } catch (e) { setErr(e.message); setSaving(false) }
  }
  const stepBtn = (key, title, sub) => (
    <button type="button" onClick={() => setStep(key)} className={'px-3.5 py-3 rounded-xl border-2 text-left transition-all active:scale-[0.98] ' + (step === key ? 'border-[#115997] bg-[#115997]/[0.06]' : 'border-gray-200 hover:bg-gray-50')}>
      <span className={'block text-sm font-bold ' + (step === key ? 'text-[#115997]' : 'text-gray-800')}>{title}</span>
      <span className="block text-[11px] text-gray-500 mt-0.5">{sub}</span>
    </button>
  )
  return (
    <Sheet title="New Estimate" sub="Someone who wants a price" onClose={onClose} footer={<PrimaryBtn onClick={save} disabled={!ok || saving}>{saving ? 'Saving...' : step === 'inspection' && inspDate ? 'Add And Book Inspection' : 'Add Estimate'}</PrimaryBtn>}>
      <button type="button" onClick={() => setJustCalled(v => !v)} className={'w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors ' + (justCalled ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 hover:bg-gray-50')}>
        <span className={'w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ' + (justCalled ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-300')}>{justCalled && <Icon d={I.done} className="w-3 h-3" />}</span>
        <span className="text-sm"><span className="font-semibold text-gray-800">They Just Called</span><span className="block text-xs text-gray-500">Marks the lead as a phone call</span></span>
      </button>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input value={f.name} onChange={set('name')} placeholder="Name *" autoFocus style={{ fontSize: '16px' }} className={inputCls} />
        <input value={f.phone} onChange={set('phone')} placeholder="Phone" type="tel" style={{ fontSize: '16px' }} className={inputCls} />
        <input value={f.email} onChange={set('email')} placeholder="Email" type="email" style={{ fontSize: '16px' }} className={inputCls} />
        <ThemedSelect value={f.service_type} onChange={(v) => setF(p => ({ ...p, service_type: v }))} placeholder="Service" options={SERVICE_OPTIONS.map(s => ({ value: s, label: s }))} />
        <input value={f.address} onChange={set('address')} placeholder="Property address" autoComplete="street-address" style={{ fontSize: '16px' }} className={inputCls + ' sm:col-span-2'} />
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">Have We Given Them A Price Yet?</p>
        <div className="grid grid-cols-2 gap-2">
          {stepBtn('inspection', 'Not Yet', 'We need to see the job first')}
          {stepBtn('quoted', 'Yes, Already Quoted', 'They have a price from us')}
        </div>
      </div>
      {step === 'inspection' && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500">Inspection Time <span className="font-normal text-gray-400">(skip if not set yet)</span></p>
          <SlotPicker date={inspDate} time={inspTime} onDate={setInspDate} onTime={setInspTime} />
          {inspDate && <button type="button" onClick={() => { setInspDate(''); setInspTime('') }} className="text-xs font-semibold text-gray-500 hover:text-gray-700">Clear Time</button>}
        </div>
      )}
      {step === 'quoted' && (
        <div className="space-y-2">
          <input value={f.scope_of_work} onChange={set('scope_of_work')} placeholder="What the price was for, e.g. crawl space encapsulation" style={{ fontSize: '16px' }} className={inputCls} />
          <div className="relative"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Price (optional)" style={{ fontSize: '16px' }} className={inputCls + ' pl-7'} /></div>
          <p className="text-[11px] text-gray-500 px-1">We will check in with them in 2 days.</p>
        </div>
      )}
      <textarea value={f.notes} onChange={set('notes')} rows={2} placeholder="Notes (optional)" style={{ fontSize: '16px' }} className={inputCls + ' resize-none'} />
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// ---------------- The buttons ----------------
// compact: the row version for lists (fewest buttons that cover the next step).
export default function EstimateFlow({ record, user, canMessage = true, onChanged, compact = false, contactButtons = true, showCall = false, className = '' }) {
  const [sheet, setSheet] = useState(null)
  const call = useCall({ record, user, canMessage, onChanged })
  const stage = normalizeStage(record.status)
  const done = (data, msg) => { setSheet(null); onChanged?.(data, msg) }
  const phone = hasRealPhone(record)

  const btn = 'flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all active:scale-[0.97] ' + (compact ? 'h-9 px-3 text-xs' : 'py-3 px-4 text-sm')
  const textBtn = record.source === 'thumbtack' && record.external_url && contactButtons
    ? <a key="text" href={record.external_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={btn + ' bg-sky-600 text-white hover:bg-sky-700'}><Icon d={I.text} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Thumbtack</a>
    : phone && contactButtons
    ? <button key="text" onClick={(e) => { e.stopPropagation(); setSheet('text') }} className={btn + ' bg-violet-50 text-violet-700 hover:bg-violet-100'}><Icon d={I.text} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Text</button>
    : null
  const callBtn = phone && contactButtons && (!compact || showCall)
    ? <a href={'tel:' + String(record.phone).replace(/\D/g, '')} onClick={(e) => { e.stopPropagation(); call.start() }} className={btn + (compact ? ' bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm' : ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50')}><Icon d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Call</a>
    : null

  let buttons = []
  if (stage === 'estimate') {
    buttons = [
      textBtn,
      <button key="log" onClick={(e) => { e.stopPropagation(); setSheet('follow') }} className={btn + ' bg-[#115997] text-white hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20'}><Icon d={I.check} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Log' : 'Log Follow-Up'}</button>,
      <button key="job" onClick={(e) => { e.stopPropagation(); setSheet('convert') }} className={btn + ' bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}><Icon d={I.job} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Job' : 'Convert To Job'}</button>,
    ]
    if (!compact || showCall) buttons.unshift(callBtn)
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
      record.source === 'thumbtack' && record.external_url && contactButtons
        ? <button key="rev" onClick={(e) => { e.stopPropagation(); askThumbtackReview(record, user, onChanged) }} className={btn + ' bg-sky-600 text-white hover:bg-sky-700'}><Icon d={I.star} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Ask Review' : 'Ask Thumbtack Review'}</button>
        : canMessage && phone && contactButtons ? <button key="rev" onClick={(e) => { e.stopPropagation(); setSheet('review') }} className={btn + ' bg-amber-50 text-amber-700 hover:bg-amber-100'}><Icon d={I.star} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />{compact ? 'Review' : 'Review Text'}</button> : null,
      compact ? null : <button key="re" onClick={() => setSheet('reopen')} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d={I.undo} />Reopen</button>,
    ]
  } else {
    buttons = [<button key="re" onClick={(e) => { e.stopPropagation(); setSheet('reopen') }} className={btn + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}><Icon d={I.undo} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />Reopen</button>]
  }
  buttons = buttons.filter(Boolean)
  // A call with no result logged yet: that comes first in the row.
  if (compact && record.call_pending_at) {
    buttons = [<button key="cr" onClick={(e) => { e.stopPropagation(); call.openResult() }} className={btn + ' bg-red-50 text-red-700 hover:bg-red-100'}><Icon d={I.clock} className="w-3.5 h-3.5" />Call Result</button>, ...buttons.filter(b => b !== callBtn)]
  }

  const sheets = (
    <>
      {call.sheet && <span className="contents" onClick={(e) => e.stopPropagation()}>{call.sheet}</span>}
      {sheet && <span className="contents" onClick={(e) => e.stopPropagation()}>
      {sheet === 'text' && <TextSheet record={record} user={user} canMessage={canMessage} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === 'review' && <ReviewSheet record={record} user={user} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === 'follow' && <FollowUpSheet record={record} user={user} onClose={() => setSheet(null)} onDone={done} openConvert={() => setSheet('convert')} />}
      {sheet === 'convert' && <ConvertSheet record={record} user={user} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === 'complete' && <CompleteSheet record={record} user={user} canMessage={canMessage} onClose={() => setSheet(null)} onDone={done} />}
      {['snooze', 'inspection', 'quote', 'job_date', 'finish', 'lost', 'reopen'].includes(sheet) && <SimpleSheet kind={sheet} record={record} user={user} onClose={() => setSheet(null)} onDone={done} />}
      </span>}
    </>
  )

  if (!compact) return <StatusCard record={record} user={user} canMessage={canMessage} onChanged={onChanged} open={setSheet} call={call}>{sheets}</StatusCard>

  return (
    <>
      <div className={'flex items-center gap-1.5 ' + className} onClick={(e) => e.stopPropagation()}>
        {buttons.map((b, i) => <span key={i} className="contents">{b}</span>)}
      </div>
      {sheets}
    </>
  )
}

// ---------------- The record page card ----------------
// Three questions a glance should answer: is the estimate scheduled, when does
// the work start, when will it be done. When the done-by day comes it asks
// "is this job done?" so the review text goes out.
const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US')
const shortDate = (d) => prettyDate(d, { month: 'short', day: 'numeric' })
function longDate(d) { return prettyDate(d, { weekday: 'short', month: 'short', day: 'numeric' }) }

function Row({ n, q, a, tone = 'text-gray-900', done, action }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-0">
      <span className={'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ' + (done ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500')}>{done ? <Icon d={I.done} className="w-4 h-4" /> : n}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-gray-500">{q}</p>
        <p className={'text-[15px] font-bold leading-snug ' + tone}>{a}</p>
      </div>
      {action && <button onClick={action.onClick} className={'flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-[0.97] ' + (action.tone || 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50')}>{action.label}</button>}
    </div>
  )
}

const small = 'py-2.5 rounded-xl text-xs font-semibold transition-colors'

function StatusCard({ record: r, user, canMessage, onChanged, open, call, children }) {
  const stage = normalizeStage(r.status)
  const step = stage === 'estimate' ? estimateStep(r) : null
  const phone = hasRealPhone(r)
  const today = todayET()
  const end = jobDoneBy(r)
  const checkDone = needsDoneCheck(r, today)

  if (stage === 'lost') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
        <p className="text-[15px] font-bold text-gray-900">Did Not Go Ahead</p>
        <p className="text-sm text-gray-500 mt-0.5">{r.close_reason || 'No reason given'}{r.lost_at ? ` · ${sinceShort(r.lost_at)}` : ''}</p>
        <button onClick={() => open('reopen')} className={'mt-3 w-full ' + small + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}>Reopen As An Estimate</button>
        {children}
      </div>
    )
  }

  // 1. Estimate scheduled?
  let q1
  if (r.scheduled_date && r.scheduled_date >= today) q1 = { a: `Yes, ${daysFromToday(r.scheduled_date) === 0 ? 'Today' : longDate(r.scheduled_date)}${r.scheduled_time ? ' · ' + r.scheduled_time : ''}`, tone: 'text-cyan-700', action: stage === 'estimate' ? { label: 'Change', onClick: () => open('inspection') } : null }
  else if (r.scheduled_date) q1 = { a: `Done ${shortDate(r.scheduled_date)}`, done: true }
  else if (stage !== 'estimate' || step?.key === 'quoted') q1 = { a: 'Already Given', done: true }
  else q1 = { a: 'Not Yet', tone: 'text-amber-600', action: { label: 'Schedule', onClick: () => open('inspection'), tone: 'bg-cyan-600 text-white hover:bg-cyan-700' } }

  // 2. When does work start?
  let q2
  if (stage === 'estimate') q2 = { a: 'Waiting On Their Yes', tone: 'text-gray-400', action: { label: 'They Said Yes', onClick: () => open('convert'), tone: step?.key === 'quoted' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' } }
  else if (stage === 'job') q2 = r.job_date
    ? { a: `${r.job_date < today ? 'Started ' : daysFromToday(r.job_date) === 0 ? 'Today, ' : ''}${longDate(r.job_date)}${r.job_time ? ' · ' + r.job_time : ''}`, tone: 'text-violet-700', done: r.job_date < today, action: { label: 'Change', onClick: () => open('job_date') } }
    : { a: 'No Date Yet', tone: 'text-amber-600', action: { label: 'Set Date', onClick: () => open('job_date'), tone: 'bg-violet-600 text-white hover:bg-violet-700' } }
  else q2 = { a: r.job_date ? `Started ${shortDate(r.job_date)}` : 'Started', done: true }

  // 3. When will it be done?
  const doneDate = r.completed_at ? new Date(r.completed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
  let q3
  if (stage === 'estimate') q3 = { a: 'After They Say Yes', tone: 'text-gray-400' }
  else if (stage === 'job') q3 = !end
    ? { a: 'Not Set', tone: 'text-gray-400' }
    : end < today ? { a: `Was Due ${longDate(end)}`, tone: 'text-red-600', action: { label: 'Change', onClick: () => open('job_date') } }
    : { a: end === today ? 'Today' : longDate(end), tone: 'text-gray-900', action: { label: 'Change', onClick: () => open('job_date') } }
  else q3 = { a: doneDate ? `Done ${doneDate}` : 'Done', done: true }

  const fu = followUpLabel(r.next_follow_up)
  const tries = r.followup_count || 0
  const quote = Number(r.quoted_amount) || 0

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 sm:px-5 py-1.5">
      <Row n={1} q="Estimate Scheduled?" {...q1} />
      <Row n={2} q="When Does Work Start?" {...q2} />
      <Row n={3} q="When Will It Be Done?" {...q3} />

      {stage === 'job' && checkDone && (
        <div className="mt-3 mb-2 rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3">
          <p className="text-sm font-bold text-amber-900">Is This Job Done?</p>
          <p className="text-xs text-amber-800 mt-0.5">Mark it done and you can send the Google review text right away.</p>
          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <button onClick={() => open('complete')} className={small + ' bg-emerald-600 text-white hover:bg-emerald-700'}>Yes, It&apos;s Done</button>
            <button onClick={() => open('finish')} className={small + ' bg-white border border-amber-200 text-amber-800 hover:bg-amber-100'}>Not Yet</button>
          </div>
        </div>
      )}
      {stage === 'job' && checkDone && <button onClick={() => open('lost')} className={'w-full mb-2 ' + small + ' text-gray-500 hover:bg-gray-50'}>Job Cancelled</button>}
      {stage === 'job' && !checkDone && (
        <div className="grid grid-cols-2 gap-2 my-3">
          <button onClick={() => open('complete')} className={small + ' bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}>Mark Job Done</button>
          <button onClick={() => open('lost')} className={small + ' bg-gray-100 text-gray-600 hover:bg-gray-200'}>Job Cancelled</button>
        </div>
      )}

      {stage === 'estimate' && (
        <>
          <div className="mt-3 rounded-xl bg-[#F5F6F8] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] text-gray-500 font-semibold">Next Check-In</p>
                <span className={'inline-flex mt-1 px-2.5 py-1 rounded-lg text-sm font-bold ' + fu.tone}>{fu.text}</span>
              </div>
              <div className="text-right text-[11px] text-gray-500 leading-relaxed">
                <p>Reached out <span className="font-bold text-gray-800">{tries} {tries === 1 ? 'time' : 'times'}</span></p>
                <p>Last: <span className="font-bold text-gray-800">{r.last_follow_up_at ? sinceShort(r.last_follow_up_at) : 'Never'}</span></p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2.5">
              <button onClick={() => open('follow')} className={small + ' bg-[#115997] text-white hover:bg-[#0d4a7a]'}>I Reached Out</button>
              <button onClick={() => open('snooze')} className={small + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}>Change Date</button>
            </div>
            <p className="text-[11px] text-gray-500 mt-2">Calls and texts from this app count on their own. Tap I Reached Out when you called or texted from your own phone.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 my-3">
            <button onClick={() => open('quote')} className={small + ' bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}>{quote > 0 ? `Price ${money(quote)}` : 'Add Price (Optional)'}</button>
            <button onClick={() => open('lost')} className={small + ' bg-gray-100 text-gray-600 hover:bg-gray-200'}>Not Going Ahead</button>
          </div>
        </>
      )}

      {stage === 'completed' && (
        <div className="grid grid-cols-2 gap-2 my-3">
          {r.source === 'thumbtack' && r.external_url
            ? <button onClick={() => askThumbtackReview(r, user, onChanged)} className={small + ' bg-sky-600 text-white hover:bg-sky-700'}>Ask Thumbtack Review</button>
            : <button onClick={() => open('review')} disabled={!(canMessage && phone)} className={small + ' bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-40'}>Send Review Text</button>}
          <button onClick={() => open('reopen')} className={small + ' bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}>Reopen</button>
        </div>
      )}

      {r.call_pending_at && !call.sheet && (
        <button onClick={call.openResult} className="mb-3 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 text-left hover:bg-red-100 transition-colors">
          <span className="flex items-center gap-2 min-w-0"><span className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" /><span className="text-sm font-semibold text-red-800 truncate">Called {sinceShort(r.call_pending_at)}. How did it go?</span></span>
          <span className="text-xs font-bold text-red-700 flex-shrink-0">Log Result</span>
        </button>
      )}
      {children}
    </div>
  )
}

// ---------------- Dashboard: "is this job done?" ----------------
export function JobDoneCheck({ record: r, user, canMessage = true, onChanged }) {
  const [sheet, setSheet] = useState(null)
  const done = (data, msg) => { setSheet(null); onChanged?.(data, msg) }
  const end = jobDoneBy(r)
  const late = end && end < todayET()
  return (
    <div className="px-4 sm:px-5 py-3 flex items-center gap-3">
      <Link href={'/admin/contacts/' + r.id} className="min-w-0 flex-1 group">
        <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-[#115997]">{r.name}</p>
        <p className={'text-[11px] font-semibold mt-0.5 ' + (late ? 'text-red-600' : 'text-amber-700')}>{late ? `Was due ${longDate(end)}` : 'Due to finish today'}{r.service_type ? <span className="text-gray-400 font-normal"> · {r.service_type}</span> : null}</p>
      </Link>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button onClick={() => setSheet('finish')} className="h-9 px-3 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50">Not Yet</button>
        <button onClick={() => setSheet('complete')} className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700">Done</button>
      </div>
      {sheet === 'complete' && <CompleteSheet record={r} user={user} canMessage={canMessage} onClose={() => setSheet(null)} onDone={done} />}
      {sheet === 'finish' && <SimpleSheet kind="finish" record={r} user={user} onClose={() => setSheet(null)} onDone={done} />}
    </div>
  )
}

export { estimateStep }
