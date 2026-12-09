'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useAdminAuth } from '../layout'

// Site Analytics: everything visitors do on waterhelpme.com.
// Data comes from the site's own tracker (rsa_site_events), not Google Analytics.

const BAR = '#115997'      // one hue for every bar: magnitude, not identity
const BAR_HOVER = '#2692cc'
const TRACK = '#eef2f6'
const TZ = 'America/New_York'

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: '90d', label: '90 Days' },
  { key: '365d', label: '12 Months' },
]

// Start of a day in Atlanta time, as a real Date.
function etMidnight(date) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const get = (t) => Number(parts.find(p => p.type === t).value)
  const guess = new Date(Date.UTC(get('year'), get('month') - 1, get('day'), 5))
  const hourInEt = Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(guess))
  return new Date(guess.getTime() - hourInEt * 3600e3)
}
function rangeDates(key) {
  const now = new Date()
  const today = etMidnight(now)
  const tomorrow = etMidnight(new Date(today.getTime() + 36 * 3600e3))
  const daysBack = (n) => etMidnight(new Date(today.getTime() - (n - 1) * 864e5 + 12 * 3600e3))
  const etParts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now)
  const y = Number(etParts.find(p => p.type === 'year').value)
  const m = Number(etParts.find(p => p.type === 'month').value)
  const monthStart = (yy, mm) => etMidnight(new Date(Date.UTC(yy, mm - 1, 1, 17)))
  switch (key) {
    case 'today': return { from: today, to: tomorrow }
    case '7d': return { from: daysBack(7), to: tomorrow }
    case 'month': return { from: monthStart(y, m), to: tomorrow }
    case 'last_month': return { from: monthStart(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1), to: monthStart(y, m) }
    case '90d': return { from: daysBack(90), to: tomorrow }
    case '365d': return { from: daysBack(365), to: tomorrow }
    default: return { from: daysBack(30), to: tomorrow }
  }
}

const fmt = (n) => (n == null || isNaN(n) ? '0' : Number(n) >= 10000 ? (Number(n) / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : Number(n).toLocaleString('en-US'))
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0)
const pct1 = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0)
const secs = (s) => { if (!s) return '0s'; const m = Math.floor(s / 60); const r = Math.round(s % 60); return m ? `${m}m ${r}s` : `${r}s` }
const dayLabel = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + 'm ago'
  if (s < 86400) return Math.floor(s / 3600) + 'h ago'
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: TZ }) + ', ' + new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ })
}
const pageName = (p) => (!p || p === '/' ? 'Home' : p.replace(/^\//, '').replace(/[-/]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))

const SOURCE_NAMES = {
  direct: 'Direct / Typed In', google: 'Google', bing: 'Bing', yahoo: 'Yahoo', duckduckgo: 'DuckDuckGo', facebook: 'Facebook',
  instagram: 'Instagram', nextdoor: 'Nextdoor', yelp: 'Yelp', homeadvisor: 'HomeAdvisor', chatgpt: 'ChatGPT', perplexity: 'Perplexity',
  claude: 'Claude', gemini: 'Gemini', gbp: 'Google Business Profile',
}
const MEDIUM_NAMES = { organic: 'Search', cpc: 'Paid Ads', social: 'Social', referral: 'Link', ai: 'AI Search', none: '', campaign: 'Campaign', email: 'Email', sms: 'Text' }
const sourceName = (s, m) => {
  const name = SOURCE_NAMES[s] || s || 'Direct / Typed In'
  const med = MEDIUM_NAMES[m] ?? m
  return med && s !== 'direct' ? `${name} (${med})` : name
}

function niceMax(v) {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10) * p
}

// ───────────────────────── Pieces ─────────────────────────

function Card({ title, sub, right, children, className = '' }) {
  return (
    <section className={'bg-white rounded-xl border border-gray-100 shadow-sm ' + className}>
      <div className="px-4 sm:px-5 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-gray-900 text-sm">{title}</h3>
          {sub && <p className="text-xs text-gray-400 mt-0.5 [text-wrap:pretty]">{sub}</p>}
        </div>
        {right}
      </div>
      <div className="px-4 sm:px-5 pb-4">{children}</div>
    </section>
  )
}

function Empty({ text = 'Nothing yet in this range' }) {
  return <p className="text-sm text-gray-400 py-6 text-center">{text}</p>
}

// Stat tile: value, then change vs the previous period of the same length.
function Stat({ label, value, prev, display, goodWhenUp = true, hint }) {
  const hasPrev = prev != null && prev > 0
  const change = hasPrev ? Math.round(((value - prev) / prev) * 100) : null
  const up = change > 0
  const good = change === 0 || change == null ? null : (up === goodWhenUp)
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3.5" title={hint}>
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1 leading-none">{display ?? fmt(value)}</p>
      <p className="text-[11px] mt-1.5 h-4 flex items-center gap-1">
        {change == null ? (
          <span className="text-gray-300">No earlier data</span>
        ) : (
          <>
            <span className={'inline-flex items-center gap-0.5 font-semibold ' + (good == null ? 'text-gray-500' : good ? 'text-green-700' : 'text-red-600')}>
              {change !== 0 && <svg className={'w-3 h-3 ' + (up ? '' : 'rotate-180')} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>}
              {change > 0 ? '+' : ''}{change}%
            </span>
            <span className="text-gray-400">vs previous</span>
          </>
        )}
      </p>
    </div>
  )
}

// Ranked horizontal bars: one hue, largest first, the number at the bar end.
function RankBars({ rows, valueKey, labelKey = 'label', render, max: maxIn, limit = 12, detail }) {
  const [showAll, setShowAll] = useState(false)
  if (!rows?.length) return <Empty />
  const max = maxIn || Math.max(...rows.map(r => Number(r[valueKey]) || 0), 1)
  const shown = showAll ? rows : rows.slice(0, limit)
  return (
    <div>
      <ul className="space-y-2.5">
        {shown.map((r, i) => {
          const v = Number(r[valueKey]) || 0
          return (
            <li key={i} className="group" title={detail ? detail(r) : undefined}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-gray-700 min-w-0 truncate">{render ? render(r) : r[labelKey]}</span>
                <span className="font-semibold text-gray-900 tabular-nums flex-shrink-0">{fmt(v)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full" style={{ background: TRACK }}>
                <div className="h-2 rounded-full transition-[width,background-color] duration-300 group-hover:brightness-125" style={{ width: Math.max(2, (100 * v) / max) + '%', background: BAR }} />
              </div>
              {detail && <p className="text-[11px] text-gray-400 mt-0.5">{detail(r)}</p>}
            </li>
          )
        })}
      </ul>
      {rows.length > limit && (
        <button onClick={() => setShowAll(s => !s)} className="mt-3 text-xs font-semibold text-[#115997] hover:underline">
          {showAll ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}

// Column chart with gridlines, a hover tooltip on each column, and sparse x labels.
function Columns({ data, height = 180, tickEvery = 1, valueLabel = 'clicks' }) {
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...data.map(d => d.value), 0))
  const ticks = [0, max / 2, max]
  return (
    <div className="relative select-none">
      <div className="flex">
        <div className="relative w-8 flex-shrink-0" style={{ height }}>
          {ticks.map(t => (
            <span key={t} className="absolute right-2 text-[10px] text-gray-400 tabular-nums -translate-y-1/2" style={{ top: height - (t / max) * height }}>{fmt(t)}</span>
          ))}
        </div>
        <div className="relative flex-1 min-w-0" style={{ height }} onMouseLeave={() => setHover(null)}>
          {ticks.map(t => <div key={t} className="absolute inset-x-0 border-t border-gray-100" style={{ top: height - (t / max) * height }} />)}
          <div className="absolute inset-0 flex items-end">
            {data.map((d, i) => (
              <div
                key={i}
                className="flex-1 h-full flex items-end justify-center cursor-default outline-none"
                style={{ padding: '0 1px' }}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${d.full || d.label}: ${d.value} ${valueLabel}`}
              >
                <div
                  className="w-full transition-colors"
                  style={{
                    maxWidth: 24,
                    height: d.value ? Math.max(2, (d.value / max) * height) : 0,
                    background: hover === i ? BAR_HOVER : BAR,
                    borderRadius: '4px 4px 0 0',
                  }}
                />
              </div>
            ))}
          </div>
          {hover != null && data[hover] && (
            <div
              className="absolute z-10 -translate-x-1/2 pointer-events-none bg-gray-900 text-white rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap"
              style={{ left: `${((hover + 0.5) / data.length) * 100}%`, top: Math.max(0, height - (data[hover].value / max) * height - 52) }}
            >
              <p className="text-sm font-bold tabular-nums leading-tight">{fmt(data[hover].value)} <span className="font-normal text-white/70 text-xs">{valueLabel}</span></p>
              <p className="text-[11px] text-white/70 leading-tight">{data[hover].full || data[hover].label}</p>
            </div>
          )}
        </div>
      </div>
      <div className="flex pl-8 mt-1.5">
        {data.map((d, i) => (
          <div key={i} className="flex-1 text-center text-[10px] text-gray-400 overflow-visible whitespace-nowrap">
            {i % tickEvery === 0 ? d.label : ''}
          </div>
        ))}
      </div>
    </div>
  )
}

function Segmented({ options, value, onChange, small }) {
  return (
    <div className={'inline-flex gap-1 bg-gray-100 rounded-xl p-1 ' + (small ? 'flex-nowrap flex-shrink-0' : 'flex-wrap')}>
      {options.map(o => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={'whitespace-nowrap ' + (small ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]') + ' rounded-lg font-semibold transition-colors ' + (value === o.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Table({ cols, rows, limit = 10, empty }) {
  const [showAll, setShowAll] = useState(false)
  if (!rows?.length) return <Empty text={empty} />
  const shown = showAll ? rows : rows.slice(0, limit)
  return (
    <div>
      <div className="overflow-x-auto -mx-4 sm:-mx-5">
        <table className="w-full text-[13px] min-w-[520px]">
          <thead>
            <tr className="text-[11px] text-gray-400 border-b border-gray-100">
              {cols.map((c, i) => <th key={i} className={'font-semibold py-2 px-4 sm:px-5 first:pl-4 sm:first:pl-5 ' + (c.right ? 'text-right' : 'text-left')}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => (
              <tr key={ri} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                {cols.map((c, ci) => (
                  <td key={ci} className={'py-2.5 px-4 sm:px-5 ' + (c.right ? 'text-right tabular-nums text-gray-900' : 'text-gray-700') + (ci === 0 ? ' max-w-[260px] truncate' : '')}>
                    {c.render ? c.render(r) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button onClick={() => setShowAll(s => !s)} className="mt-3 text-xs font-semibold text-[#115997] hover:underline">
          {showAll ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}

// Funnel steps as a meter list: each step's share of the first step.
function Funnel({ steps }) {
  const top = steps[0]?.value || 0
  if (!top) return <Empty />
  return (
    <ul className="space-y-3">
      {steps.map((s, i) => (
        <li key={i}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-gray-700">{s.label}</span>
            <span className="tabular-nums"><span className="font-semibold text-gray-900">{fmt(s.value)}</span>{i > 0 && <span className="text-gray-400 text-xs ml-1.5">{pct(s.value, top)}%</span>}</span>
          </div>
          <div className="mt-1 h-2 rounded-full" style={{ background: TRACK }}>
            <div className="h-2 rounded-full" style={{ width: Math.max(2, pct(s.value, top)) + '%', background: BAR }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

const Badge = ({ children, tone = 'gray' }) => {
  const tones = { gray: 'bg-gray-100 text-gray-600', blue: 'bg-sky-50 text-sky-700', green: 'bg-green-50 text-green-700', amber: 'bg-amber-50 text-amber-700' }
  return <span className={'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ' + tones[tone]}>{children}</span>
}

// ───────────────────────── Page ─────────────────────────

const TREND_METRICS = [
  { key: 'visitors', label: 'Visitors', unit: 'visitors' },
  { key: 'page_views', label: 'Page Views', unit: 'page views' },
  { key: 'calls', label: 'Call Clicks', unit: 'call clicks' },
  { key: 'opens', label: 'Estimate Opens', unit: 'opens' },
  { key: 'leads', label: 'Requests', unit: 'requests' },
]
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hourLabel = (h) => (h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : h - 12 + 'p')

export default function AnalyticsPage() {
  const { user, hasPermission } = useAdminAuth()
  const allowed = hasPermission('dashboard')
  const [range, setRange] = useState('month')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [trend, setTrend] = useState('visitors')
  const [trendTable, setTrendTable] = useState(false)
  const [callView, setCallView] = useState('buttons')
  const reqId = useRef(0)

  const load = useCallback(async () => {
    if (!user?.id) return
    const id = ++reqId.current
    setLoading(true); setError('')
    try {
      const { from, to } = rangeDates(range)
      const r = await fetch(`/api/admin/analytics?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`, { headers: { 'x-admin-user-id': user.id } })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Could not load analytics')
      if (id === reqId.current) setData({ ...d, from, to })
    } catch (e) {
      if (id === reqId.current) setError(e.message)
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }, [user, range])

  useEffect(() => { load() }, [load])

  // Every day in the range, including days with nothing, so gaps show as gaps.
  const daily = useMemo(() => {
    if (!data) return []
    const byDay = Object.fromEntries((data.daily || []).map(d => [d.day, d]))
    const out = []
    const end = Math.min(data.to.getTime(), Date.now())
    for (let t = data.from.getTime() + 12 * 3600e3; t < end; t += 864e5) {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t))
      if (out.length && out[out.length - 1].day === day) continue
      out.push(byDay[day] || { day, visitors: 0, page_views: 0, calls: 0, opens: 0, leads: 0 })
    }
    return out
  }, [data])

  if (!allowed) return <div className="px-4 py-16 text-center"><p className="text-gray-400 font-medium">You don{"'"}t have access to analytics</p></div>
  if (!data && loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>

  const t = data?.totals || {}
  const p = data?.previous || {}
  const sessions = t.sessions || 0
  const convRate = pct1(t.converted_sessions, sessions)
  const prevConv = pct1(p.converted_sessions, p.sessions)
  const bounce = pct(t.bounced_sessions, sessions)
  const prevBounce = pct(p.bounced_sessions, p.sessions)
  const metric = TREND_METRICS.find(m => m.key === trend)
  const tickEvery = daily.length > 60 ? 14 : daily.length > 20 ? 5 : daily.length > 10 ? 2 : 1
  const noData = data && !t.page_views && !(data.journeys || []).length

  const hours = Array.from({ length: 24 }, (_, h) => ({ label: hourLabel(h), full: hourLabel(h).replace('a', ' AM').replace('p', ' PM') + ' (Atlanta time)', value: (data?.call_hours || []).find(x => x.hour === h)?.clicks || 0 }))
  const weekdays = WEEKDAYS.map((w, i) => ({ label: w, value: (data?.call_weekdays || []).find(x => x.dow === i)?.clicks || 0 }))
  const scroll = data?.scroll || {}
  const promo = data?.promo || {}

  return (
    <div className="px-4 py-5 sm:py-8 pb-28">
      {/* Header + the one filter row that scopes everything below */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 mb-5">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Site Analytics</h2>
          <p className="text-gray-400 text-sm mt-0.5 [text-wrap:pretty]">
            Every visit, call click and estimate request on waterhelpme.com. Your team{"'"}s own visits are not counted.
          </p>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0">
          <Segmented options={RANGES} value={range} onChange={setRange} />
          <button onClick={load} className="w-9 h-9 flex-shrink-0 rounded-xl border border-gray-200 bg-white flex items-center justify-center text-gray-500 hover:text-gray-900" aria-label="Refresh">
            <svg className={'w-4 h-4 ' + (loading ? 'animate-spin' : '')} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl p-3 bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
          <p className="text-sm text-amber-800">Could not load analytics: {error}</p>
          <button onClick={load} className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-white border border-amber-200 rounded-lg">Retry</button>
        </div>
      )}

      {noData && (
        <div className="mb-5 rounded-xl p-4 bg-sky-50 border border-sky-100">
          <p className="text-sm font-semibold text-sky-900">No visits recorded in this range yet</p>
          <p className="text-xs text-sky-800/80 mt-1 [text-wrap:pretty]">
            {data.tracking_since
              ? `Tracking has been running since ${new Date(data.tracking_since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Try a longer range.`
              : 'Tracking starts the moment this update is live. Visits from browsers logged into this admin are skipped on purpose, so open the site in a private window to see your own test show up.'}
          </p>
        </div>
      )}

      <div className={'space-y-5 transition-opacity ' + (loading ? 'opacity-60' : '')}>
        {/* KPI row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Visitors" value={t.visitors || 0} prev={p.visitors} hint="Different people (browsers) who viewed at least one page" />
          <Stat label="Call Button Clicks" value={t.call_clicks || 0} prev={p.call_clicks} hint="Taps on any phone number or Call button" />
          <Stat label="Estimate Requests" value={t.leads || 0} prev={p.leads} hint="Forms sent from the website" />
          <Stat label="Visits That Called Or Requested" value={convRate} prev={prevConv} display={convRate + '%'} hint="Share of visits with a call click or a form sent" />
          <Stat label="Visits" value={sessions} prev={p.sessions} hint="A visit ends after 30 minutes of no activity" />
          <Stat label="Page Views" value={t.page_views || 0} prev={p.page_views} />
          <Stat label="Avg Time On A Page" value={t.avg_seconds || 0} prev={p.avg_seconds} display={secs(t.avg_seconds)} hint="Only counts time the page was on screen" />
          <Stat label="Left After One Page" value={bounce} prev={prevBounce} display={bounce + '%'} goodWhenUp={false} hint="Visits that saw one page and clicked nothing" />
        </div>

        {/* Trend */}
        <Card
          title={metric.label + ' Per Day'}
          sub={`${fmt(daily.reduce((s, d) => s + (d[trend] || 0), 0))} total in this range`}
          right={<button onClick={() => setTrendTable(v => !v)} className="text-xs font-semibold text-[#115997] hover:underline flex-shrink-0">{trendTable ? 'Show Chart' : 'Show Table'}</button>}
        >
          <div className="mb-4 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <Segmented small options={TREND_METRICS} value={trend} onChange={setTrend} />
          </div>
          {trendTable ? (
            <Table
              limit={31}
              cols={[
                { label: 'Day', render: r => dayLabel(r.day) },
                { label: 'Visitors', right: true, key: 'visitors' },
                { label: 'Page Views', right: true, key: 'page_views' },
                { label: 'Call Clicks', right: true, key: 'calls' },
                { label: 'Estimate Opens', right: true, key: 'opens' },
                { label: 'Requests', right: true, key: 'leads' },
              ]}
              rows={[...daily].reverse()}
            />
          ) : (
            <Columns
              data={daily.map(d => ({ label: dayLabel(d.day), full: new Date(d.day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }), value: d[trend] || 0 }))}
              tickEvery={tickEvery}
              valueLabel={metric.unit}
            />
          )}
        </Card>

        {/* Calls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card
            title="Which Call Buttons Get Clicked"
            sub={`${fmt(t.call_clicks)} call clicks from ${fmt(t.callers)} ${t.callers === 1 ? 'person' : 'people'}`}
            right={<Segmented small options={[{ key: 'buttons', label: 'Button' }, { key: 'pages', label: 'Page' }]} value={callView} onChange={setCallView} />}
          >
            {callView === 'buttons' ? (
              <RankBars
                rows={data?.call_buttons}
                valueKey="clicks"
                detail={r => `${fmt(r.people)} ${r.people === 1 ? 'person' : 'people'}, ${pct(r.mobile, r.clicks)}% on phones`}
              />
            ) : (
              <RankBars rows={data?.call_pages} valueKey="clicks" render={r => <span title={r.path}>{pageName(r.path)}</span>} />
            )}
          </Card>
          <div className="space-y-5">
            <Card title="When People Click Call" sub="By hour of day, Atlanta time">
              {t.call_clicks ? <Columns data={hours} height={120} tickEvery={6} valueLabel="call clicks" /> : <Empty />}
            </Card>
            <Card title="Call Clicks By Day Of Week">
              {t.call_clicks ? <Columns data={weekdays} height={100} valueLabel="call clicks" /> : <Empty />}
            </Card>
          </div>
        </div>

        {/* Estimate window + forms */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="What Opens The Estimate Form" sub="The button, banner or pop-up that opened it" className="lg:col-span-2">
            <RankBars rows={data?.estimate_triggers} valueKey="opens" detail={r => (r.promo ? `${fmt(r.promo)} showed the $500 offer` : null)} />
          </Card>
          <Card title="Estimate Form Funnel" sub="From opening a form to sending it">
            <Funnel steps={[
              { label: 'Estimate form opened', value: t.estimate_opens || 0 },
              { label: 'Started typing', value: t.form_starts || 0 },
              { label: 'Request sent', value: t.leads || 0 },
            ]} />
            <div className="mt-4 pt-3 border-t border-gray-100 grid grid-cols-2 gap-3 text-center">
              <div><p className="text-lg font-bold tabular-nums text-gray-900">{fmt(promo.modal_closed)}</p><p className="text-[11px] text-gray-500">Closed without sending</p></div>
              <div><p className="text-lg font-bold tabular-nums text-gray-900">{fmt(promo.form_errors)}</p><p className="text-[11px] text-gray-500">Form errors shown</p></div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Where Requests Came From" sub="Which form each request was sent from">
            <RankBars rows={data?.lead_forms} valueKey="leads" />
          </Card>
          <Card title="$500 Off Offer" sub="Exit pop-up on computers, banner on phones">
            <Funnel steps={[
              { label: 'Offer shown (pop-up + banner)', value: (promo.popup_shown || 0) + (promo.bar_shown || 0) },
              { label: 'Offer form opened', value: promo.promo_opens || 0 },
              { label: 'Claimed with a request', value: promo.promo_leads || 0 },
            ]} />
            <p className="text-[11px] text-gray-400 mt-3">{fmt(promo.popup_shown)} pop-ups, {fmt(promo.bar_shown)} phone banners, {fmt(promo.bar_closed)} banners closed</p>
          </Card>
          <Card title="Other Clicks" sub="Buttons and links besides calls">
            <RankBars rows={data?.cta_clicks} valueKey="clicks" limit={8} />
          </Card>
        </div>

        {/* Traffic */}
        <Card title="Where Visitors Come From" sub="How each visit arrived, and how many of those visits called or sent a request">
          <Table
            limit={12}
            cols={[
              { label: 'Source', render: r => sourceName(r.source, r.medium) },
              { label: 'Visits', right: true, render: r => fmt(r.sessions) },
              { label: 'Visitors', right: true, render: r => fmt(r.visitors) },
              { label: 'Called', right: true, render: r => fmt(r.call_sessions) },
              { label: 'Requests', right: true, render: r => fmt(r.leads) },
              { label: 'Converted', right: true, render: r => pct1(Number(r.call_sessions) + Number(r.leads), r.sessions) + '%' },
            ]}
            rows={data?.sources}
          />
          {(data?.campaigns || []).length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold text-gray-500 mb-1">Campaigns (from utm_campaign links)</p>
              <Table
                cols={[
                  { label: 'Campaign', key: 'campaign' },
                  { label: 'Source', render: r => SOURCE_NAMES[r.source] || r.source },
                  { label: 'Visits', right: true, render: r => fmt(r.sessions) },
                  { label: 'Called', right: true, render: r => fmt(r.call_sessions) },
                  { label: 'Requests', right: true, render: r => fmt(r.leads) },
                ]}
                rows={data.campaigns}
              />
            </div>
          )}
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Top Pages" sub="Views, plus the calls and requests that happened on each page">
            <Table
              limit={10}
              cols={[
                { label: 'Page', render: r => <span title={r.path}>{pageName(r.path)}</span> },
                { label: 'Views', right: true, render: r => fmt(r.views) },
                { label: 'Calls', right: true, render: r => fmt(r.calls) },
                { label: 'Requests', right: true, render: r => fmt(r.leads) },
                { label: 'Avg Time', right: true, render: r => secs(r.avg_seconds) },
                { label: 'Read 75%', right: true, render: r => (r.read_75 ?? 0) + '%' },
              ]}
              rows={data?.pages}
            />
          </Card>
          <Card title="Landing Pages" sub="The first page of each visit">
            <Table
              limit={10}
              cols={[
                { label: 'Page', render: r => <span title={r.path}>{pageName(r.path)}</span> },
                { label: 'Visits', right: true, render: r => fmt(r.sessions) },
                { label: 'Calls', right: true, render: r => fmt(r.calls) },
                { label: 'Requests', right: true, render: r => fmt(r.leads) },
                { label: 'Left Right Away', right: true, render: r => pct(r.bounces, r.sessions) + '%' },
              ]}
              rows={data?.landing_pages}
            />
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Devices" sub="Visits by device, with how many called">
            <RankBars
              rows={(data?.devices || []).map(d => ({ ...d, label: d.device.charAt(0).toUpperCase() + d.device.slice(1) }))}
              valueKey="sessions"
              detail={r => `${pct(r.call_sessions, r.sessions)}% called, ${fmt(r.leads)} requests`}
            />
          </Card>
          <Card title="Cities" sub="Approximate, from the visitor's internet connection">
            <RankBars
              rows={(data?.cities || []).map(c => ({ ...c, label: c.city + (c.region ? ', ' + c.region : '') }))}
              valueKey="sessions"
              limit={8}
              detail={r => (Number(r.call_sessions) || Number(r.leads) ? `${fmt(r.call_sessions)} called, ${fmt(r.leads)} requests` : null)}
            />
          </Card>
          <Card title="How Far People Read" sub="Share of page views that scrolled this far">
            <Funnel steps={[
              { label: 'Opened the page', value: scroll.views || 0 },
              { label: 'Read 25%', value: scroll.d25 || 0 },
              { label: 'Read half', value: scroll.d50 || 0 },
              { label: 'Read 75%', value: scroll.d75 || 0 },
              { label: 'Reached the bottom', value: scroll.d100 || 0 },
            ]} />
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Outside Links, Texts And Emails" sub="Reviews, Yelp, Facebook and other listings">
            <RankBars rows={data?.outbound} valueKey="clicks" limit={8} />
          </Card>
          <Card title="Browsers" sub="Visits by browser and phone or computer system">
            <RankBars rows={(data?.browsers || []).map(b => ({ ...b, label: `${b.browser} on ${b.os}` }))} valueKey="sessions" limit={8} />
          </Card>
        </div>

        {/* Requests with their source */}
        <Card title="Website Requests And Where They Came From" sub="Each request sent from the site, with the visit that led to it">
          <Table
            limit={10}
            empty="No website requests with tracking info in this range yet"
            cols={[
              { label: 'Name', render: r => <a href={`/admin/contacts/${r.id}`} className="font-semibold text-[#115997] hover:underline">{r.name || 'No name'}</a> },
              { label: 'Service', render: r => r.service_type || '' },
              { label: 'Came From', render: r => sourceName(r.attribution?.source, r.attribution?.medium) },
              { label: 'First Page', render: r => pageName(r.attribution?.landing_page) },
              { label: 'Form', render: r => <span>{r.attribution?.form || ''}{r.attribution?.opened_by && <span className="block text-[11px] text-gray-400">Opened by {r.attribution.opened_by}</span>}</span> },
              { label: 'Device', render: r => (r.attribution?.device || '').replace(/^\w/, c => c.toUpperCase()) },
              { label: 'When', render: r => timeAgo(r.created_at) },
            ]}
            rows={data?.leads_list}
          />
        </Card>

        {/* Recent visits */}
        <Card title="Recent Visits" sub="The latest 60 visits, page by page">
          {(data?.journeys || []).length ? (
            <ul className="divide-y divide-gray-50 -mx-4 sm:-mx-5">
              {data.journeys.map(j => (
                <li key={j.session_id} className="px-4 sm:px-5 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-gray-900 mr-1">{sourceName(j.source, j.medium)}</span>
                    {j.calls > 0 && <Badge tone="green">Called{j.calls > 1 ? ` x${j.calls}` : ''}</Badge>}
                    {j.leads > 0 && <Badge tone="green">Sent Request</Badge>}
                    {j.opens > 0 && !j.leads && <Badge tone="amber">Opened Form</Badge>}
                    <Badge>{(j.device || 'unknown').replace(/^\w/, c => c.toUpperCase())}</Badge>
                    {j.city && <Badge tone="blue">{j.city}{j.region ? ', ' + j.region : ''}</Badge>}
                    <span className="text-[11px] text-gray-400 ml-auto whitespace-nowrap">{timeAgo(j.started)}{j.ended && new Date(j.ended) - new Date(j.started) > 5000 ? ` · ${secs(Math.round((new Date(j.ended) - new Date(j.started)) / 1000))}` : ''}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    {(j.pages || []).map((pg, i) => (
                      <span key={i} className="inline-flex items-center gap-1">
                        {i > 0 && <svg className="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>}
                        <span className={'px-1.5 py-0.5 rounded-md text-[11px] font-medium ' + (i === 0 ? 'bg-[#115997]/10 text-[#115997]' : 'bg-gray-100 text-gray-600')}>{pageName(pg)}</span>
                      </span>
                    ))}
                    {j.page_views > (j.pages || []).length && <span className="text-[11px] text-gray-400">+{j.page_views - j.pages.length} more</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <Empty />}
        </Card>
      </div>
    </div>
  )
}
