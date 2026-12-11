'use client'

import { useState, useEffect, useCallback } from 'react'
import { Sheet, PrimaryBtn } from './EstimateFlow'

// Text a whole list (follow-ups or review requests). Nothing goes out at once:
// the texts are spread across the rest of the day from RSA's AI receptionist
// number, so carriers never see a burst. See lib/text-queue.js.

const KIND = {
  follow_up: { title: 'Text Everyone A Follow-Up', pill: 'Follow-Up', cls: 'bg-indigo-50 text-indigo-700' },
  review: { title: 'Ask Everyone For A Review', pill: 'Review', cls: 'bg-amber-50 text-amber-700' },
  review_reminder: { title: 'Review Reminders', pill: 'Review Reminder', cls: 'bg-amber-50 text-amber-600' },
}
const STATUS = {
  scheduled: { label: 'Scheduled', cls: 'bg-sky-50 text-sky-700' },
  sending: { label: 'Sending', cls: 'bg-sky-100 text-sky-800' },
  sent: { label: 'Sent', cls: 'bg-emerald-50 text-emerald-700' },
  failed: { label: 'Failed', cls: 'bg-red-50 text-red-700' },
  skipped: { label: 'Skipped', cls: 'bg-gray-100 text-gray-600' },
  cancelled: { label: 'Stopped', cls: 'bg-gray-100 text-gray-500' },
}
const time = (d) => new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })
const dayTime = (d) => {
  const sameDay = new Date(d).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) === new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York' })
  return sameDay ? time(d) : new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' })
}

async function post(user, payload) {
  const r = await fetch('/api/admin/text-queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' },
    body: JSON.stringify(payload),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Something went wrong')
  return d
}

export function BatchTextSheet({ user, kind, ids, onClose, onDone }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [out, setOut] = useState(() => new Set())
  const meta = KIND[kind]
  const toggle = (id) => setOut(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s })

  const idsKey = ids.join(',')
  useEffect(() => {
    post(user, { action: 'preview', kind, ids: idsKey.split(',').filter(Boolean) }).then(setData).catch(e => setErr(e.message))
  }, [user, kind, idsKey])

  const schedule = async () => {
    setSaving(true); setErr('')
    try {
      const d = await post(user, { action: 'schedule', kind, ids: data.items.map(it => it.contact_id).filter(id => !out.has(id)) })
      onDone(`${d.scheduled} ${d.scheduled === 1 ? 'text' : 'texts'} scheduled, ${d.first} to ${d.last}`)
    } catch (e) { setErr(e.message); setSaving(false) }
  }

  const n = (data?.items || []).filter(it => !out.has(it.contact_id)).length
  return (
    <Sheet wide title={meta.title} sub="Preview every text below. Nothing goes out until you tap Schedule." onClose={onClose}
      footer={data && <PrimaryBtn onClick={schedule} disabled={!n || saving || !data.texting_ready}>{saving ? 'Scheduling...' : n ? `Schedule ${n} ${n === 1 ? 'Text' : 'Texts'}` : 'Nobody To Text'}</PrimaryBtn>}>
      {!data && !err && <div className="flex flex-col items-center gap-3 py-10"><div className="w-8 h-8 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /><p className="text-sm text-gray-500">Writing each person&apos;s text...</p></div>}
      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-emerald-50 p-3"><p className="text-2xl font-bold text-emerald-700 tabular-nums">{n}</p><p className="text-xs font-semibold text-emerald-700">Getting A Text</p></div>
            <div className="rounded-xl bg-gray-100 p-3"><p className="text-2xl font-bold text-gray-700 tabular-nums">{data.skipped.length}</p><p className="text-xs font-semibold text-gray-600">Left Out</p></div>
            <div className="rounded-xl bg-sky-50 p-3"><p className="text-lg font-bold text-sky-800 tabular-nums leading-tight">{data.first || 'None'}</p><p className="text-xs font-semibold text-sky-700">First Text</p></div>
            <div className="rounded-xl bg-sky-50 p-3"><p className="text-lg font-bold text-sky-800 tabular-nums leading-tight">{data.last || 'None'}</p><p className="text-xs font-semibold text-sky-700">Last Text</p></div>
          </div>
          {n > 0 && <p className="text-xs text-gray-600 bg-sky-50 rounded-xl px-3 py-2.5 [text-wrap:pretty]"><span className="font-semibold text-sky-800">About {data.first} to {data.last}.</span> Uneven gaps, only 9:30am to 8:30pm, from the receptionist number. Replies land in the Inbox. Anyone you reach yourself before their turn gets skipped.</p>}
          {!data.texting_ready && <p className="text-sm text-red-600">Texting is not connected yet (VoiceAI Connect key missing in Vercel).</p>}
          {data.items.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500">{n} of {data.items.length} picked</p>
              <button type="button" onClick={() => setOut(out.size ? new Set() : new Set(data.items.map(it => it.contact_id)))} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200">{out.size ? 'Add Everyone Back' : 'Leave Everyone Out'}</button>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {data.items.map((it, i) => {
              const off = out.has(it.contact_id)
              const lone = i === data.items.length - 1 && data.items.length % 2 === 1
              return (
                <div key={it.contact_id} className={'rounded-xl border p-3 transition-opacity ' + (lone ? 'sm:col-span-2 ' : '') + (off ? 'border-gray-100 bg-gray-50 opacity-60' : 'border-gray-100')}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <p className="text-sm font-semibold text-gray-900 truncate">{it.name}</p>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {!off && it.send_at && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700">~{dayTime(it.send_at)}</span>}
                      <button type="button" onClick={() => toggle(it.contact_id)} className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + (off ? 'bg-[#115997] text-white' : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-700')}>{off ? 'Add Back' : 'Leave Out'}</button>
                    </div>
                  </div>
                  {!off && <p className="text-[13px] text-gray-600 leading-relaxed whitespace-pre-wrap">{it.body}</p>}
                </div>
              )
            })}
          </div>
          {data.skipped.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-1.5">Left Out ({data.skipped.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {data.skipped.map(s => (
                  <span key={s.contact_id} className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 border border-gray-100 pl-2.5 pr-1 py-1 text-xs font-semibold text-gray-700">
                    {s.name}<span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-700">{s.reason}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </Sheet>
  )
}

// Scheduled texts at the top of Contacts, with a way to stop the rest.
export function useTextQueue(user) {
  const [queue, setQueue] = useState([])
  const load = useCallback(() => {
    if (!user) return
    fetch('/api/admin/text-queue', { headers: { 'x-admin-user-id': user.id } })
      .then(r => r.ok ? r.json() : null).then(d => { if (d?.queue) setQueue(d.queue) }).catch(() => {})
  }, [user])
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t) }, [load])
  return [queue, load]
}

export function QueueStrip({ user, queue, onChanged, canMessage }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!queue.length) return null
  const waiting = queue.filter(q => q.status === 'scheduled' || q.status === 'sending')
  const sent = queue.filter(q => q.status === 'sent').length
  const failed = queue.filter(q => q.status === 'failed').length
  const next = waiting[0]
  if (!waiting.length && !open) {
    // Nothing left to send: a small summary only.
    return (
      <button onClick={() => setOpen(true)} className="w-full mb-4 flex items-center gap-2 flex-wrap text-left px-4 py-2.5 rounded-2xl bg-white border border-gray-100 shadow-sm">
        <span className="text-sm font-semibold text-gray-800">Scheduled Texts</span>
        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700">{sent} Sent</span>
        {failed > 0 && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700">{failed} Failed</span>}
        <span className="ml-auto text-xs font-semibold text-[#115997]">View</span>
      </button>
    )
  }
  const stop = async () => {
    setBusy(true)
    try { await post(user, { action: 'cancel' }); onChanged() } catch {} finally { setBusy(false) }
  }
  return (
    <div className="mb-4 bg-white rounded-2xl border border-sky-100 shadow-sm overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-2 flex-wrap bg-sky-50/60">
        <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
        <span className="text-sm font-bold text-gray-900">Texts Going Out</span>
        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-100 text-sky-800">{waiting.length} Waiting</span>
        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700">{sent} Sent</span>
        {failed > 0 && <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700">{failed} Failed</span>}
        {next && <span className="text-xs text-gray-600">Next: <span className="font-semibold text-gray-800">{next.name}</span> at {dayTime(next.send_at)}</span>}
        <div className="ml-auto flex gap-2">
          <button onClick={() => setOpen(o => !o)} className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50">{open ? 'Hide' : 'View All'}</button>
          {canMessage && waiting.length > 0 && <button onClick={stop} disabled={busy} className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-40">{busy ? 'Stopping...' : 'Stop The Rest'}</button>}
        </div>
      </div>
      {open && (
        <div className="divide-y divide-gray-50 max-h-[420px] overflow-y-auto">
          {queue.map(q => (
            <div key={q.id} className="px-4 py-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-gray-500 tabular-nums w-[88px]">{dayTime(q.sent_at || q.send_at)}</span>
                <span className="text-sm font-semibold text-gray-800">{q.name}</span>
                <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + KIND[q.kind].cls}>{KIND[q.kind].pill}</span>
                <span className={'px-2 py-0.5 rounded-md text-[11px] font-semibold ' + (STATUS[q.status]?.cls || '')}>{STATUS[q.status]?.label || q.status}</span>
              </div>
              {q.error && q.status !== 'sent' && <p className="text-xs text-gray-500 mt-1">{q.error}</p>}
              <p className="text-xs text-gray-600 mt-1 whitespace-pre-wrap leading-relaxed">{q.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
