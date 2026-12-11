'use client'

import { useState, useEffect, useMemo } from 'react'
import { TIME_OPTIONS, todayET, addDaysET } from '../../../lib/pipeline'

// Custom date and time picker for booking inspections and jobs (no phone or
// browser date wheel). Shows what is already on the calendar so nobody gets
// double booked: dots on each day, the day's visits, and taken time slots.
//
//   <SlotPicker date time onDate onTime excludeId />        booking (date + time)
//   <SlotPicker date onDate dateOnly showBookings={false} /> a plain follow-up date

const BRAND = '#115997'
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Everything on the calendar, shared by every picker on the page for a minute.
let cache = { at: 0, rows: null, pending: null }
function loadBookings() {
  if (cache.rows && Date.now() - cache.at < 60000) return Promise.resolve(cache.rows)
  if (cache.pending) return cache.pending
  cache.pending = fetch('/api/contact').then(r => r.json()).then(d => {
    const rows = []
    for (const s of d.data || []) {
      if (s.scheduled_date && s.status !== 'lost') rows.push({ id: s.id, name: s.name, date: s.scheduled_date, time: s.scheduled_time, kind: 'inspection' })
      if (s.job_date && (s.status === 'job' || s.status === 'completed')) rows.push({ id: s.id, name: s.name, date: s.job_date, time: s.job_time, kind: 'job' })
    }
    cache = { at: Date.now(), rows, pending: null }
    return rows
  }).catch(() => { cache.pending = null; return [] })
  return cache.pending
}

const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const pretty = (s) => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
const short = (s) => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'Someone'
const KIND = { inspection: { dot: 'bg-cyan-500', pill: 'bg-cyan-50 text-cyan-800', label: 'Inspection' }, job: { dot: 'bg-violet-500', pill: 'bg-violet-50 text-violet-800', label: 'Job' } }

export default function SlotPicker({ date, time, onDate, onTime, excludeId, dateOnly = false, showBookings = true, allowPast = false, quickDays }) {
  const today = todayET()
  const start = date || today
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 })
  const [bookings, setBookings] = useState([])

  useEffect(() => { if (showBookings) loadBookings().then(setBookings) }, [showBookings])

  const byDay = useMemo(() => {
    const map = {}
    for (const b of bookings) {
      if (b.id === excludeId) continue
      ;(map[b.date] = map[b.date] || []).push(b)
    }
    return map
  }, [bookings, excludeId])

  // Quick picks: today, tomorrow, then the next two weekdays.
  const quick = useMemo(() => {
    if (quickDays) return quickDays.map(([label, n]) => [label, addDaysET(n)])
    const out = [['Today', today], ['Tomorrow', addDaysET(1)]]
    for (let n = 2; out.length < 4 && n < 10; n++) {
      const d = addDaysET(n)
      if (new Date(d + 'T12:00:00').getDay() !== 0) out.push([new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + Number(d.slice(8)), d])
    }
    return out
  }, [today, quickDays])

  const pick = (d) => {
    onDate(d)
    setView({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 })
  }

  const firstDow = new Date(view.y, view.m, 1).getDay()
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= days; d++) cells.push(ymd(view.y, view.m, d))
  while (cells.length % 7) cells.push(null)
  const canPrev = allowPast || ymd(view.y, view.m, 1) > today.slice(0, 8) + '01' || false
  const move = (n) => setView(v => { const m = v.m + n; return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 } })

  const dayBookings = (date && byDay[date]) || []
  const takenBy = {}
  for (const b of dayBookings) if (b.time) (takenBy[b.time] = takenBy[b.time] || []).push(b)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1.5">
        {quick.map(([label, d]) => (
          <button key={d} type="button" onClick={() => pick(d)} className={'h-11 rounded-lg text-xs font-semibold border transition-colors flex flex-col items-center justify-center ' + (date === d ? 'border-[#115997] bg-[#115997] text-white' : 'border-gray-200 text-gray-700 hover:bg-gray-50')}>
            {label}
            {showBookings && byDay[d]?.length > 0 && <span className={'block text-[10px] font-medium ' + (date === d ? 'text-white/80' : 'text-gray-400')}>{byDay[d].length} booked</span>}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-gray-100 p-2.5">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <button type="button" onClick={() => move(-1)} disabled={!canPrev} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-25" aria-label="Previous month">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <p className="text-sm font-bold text-gray-900">{MONTHS[view.m]} {view.y}</p>
          <button type="button" onClick={() => move(1)} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100" aria-label="Next month">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {DOW.map((d, i) => <p key={i} className="text-center text-[10px] font-bold text-gray-400 py-1">{d}</p>)}
          {cells.map((d, i) => {
            if (!d) return <span key={i} />
            const past = !allowPast && d < today
            const on = d === date
            const list = showBookings ? (byDay[d] || []) : []
            const sunday = i % 7 === 0
            return (
              <button key={d} type="button" disabled={past} onClick={() => pick(d)}
                className={'relative h-10 rounded-lg text-sm font-semibold flex flex-col items-center justify-center transition-colors ' +
                  (on ? 'bg-[#115997] text-white shadow-sm' : past ? 'text-gray-300' : d === today ? 'text-[#115997] bg-[#115997]/[0.07] hover:bg-[#115997]/[0.12]' : sunday ? 'text-gray-400 hover:bg-gray-50' : 'text-gray-800 hover:bg-gray-100')}>
                {Number(d.slice(8))}
                {list.length > 0 && (
                  <span className="absolute bottom-1 flex gap-0.5">
                    {list.slice(0, 3).map((b, j) => <span key={j} className={'w-1 h-1 rounded-full ' + (on ? 'bg-white' : KIND[b.kind].dot)} />)}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {date && showBookings && (
        <div className="rounded-xl bg-gray-50 px-3 py-2.5">
          <p className="text-xs font-bold text-gray-700 mb-1.5">{pretty(date)}</p>
          {dayBookings.length === 0
            ? <p className="text-xs text-gray-500">Nothing booked yet. Wide open.</p>
            : (
              <div className="flex flex-wrap gap-1.5">
                {dayBookings.sort((a, b) => TIME_OPTIONS.findIndex(t => t.value === a.time) - TIME_OPTIONS.findIndex(t => t.value === b.time)).map((b, i) => (
                  <span key={i} className={'px-2 py-1 rounded-md text-[11px] font-semibold ' + KIND[b.kind].pill}>
                    {(TIME_OPTIONS.find(t => t.value === b.time)?.label || 'No time')} · {firstName(b.name)} · {KIND[b.kind].label}
                  </span>
                ))}
              </div>
            )}
        </div>
      )}

      {!dateOnly && date && (
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-1.5">Arrival Time</p>
          <div className="grid grid-cols-3 gap-1.5">
            {TIME_OPTIONS.map(t => {
              const taken = takenBy[t.value]
              const on = time === t.value
              return (
                <button key={t.value} type="button" onClick={() => onTime(on ? '' : t.value)}
                  className={'h-11 rounded-lg text-xs font-semibold border transition-colors flex flex-col items-center justify-center ' +
                    (on ? 'border-[#115997] bg-[#115997] text-white' : taken ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' : 'border-gray-200 text-gray-700 hover:bg-gray-50')}>
                  {t.label}
                  {taken && <span className={'block text-[10px] font-medium truncate max-w-full px-1 ' + (on ? 'text-white/80' : 'text-amber-700')}>{firstName(taken[0].name)}{taken.length > 1 ? ` +${taken.length - 1}` : ''}</span>}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {date && !dateOnly && !time && <p className="text-[11px] text-gray-400">Pick a time, or leave it open and set it later.</p>}
      {date && dateOnly && <p className="text-xs font-semibold text-[#115997]">{short(date)}</p>}
    </div>
  )
}
