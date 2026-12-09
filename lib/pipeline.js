// lib/pipeline.js
// Single source of truth for the Estimates and Jobs flow.
//
// The business flow:
//   Estimate  ->  Job  ->  Completed      (or Lost at any point)
//
// Every website request starts as an Estimate. An open estimate always has a
// next follow-up date, so nothing sits forgotten. Inside "Estimate" the record
// moves through real-world steps that are worked out from its data
// (no date yet, inspection booked, inspection done but no price, quoted).

export const PIPELINE_STAGES = [
  {
    key: 'estimate',
    label: 'Estimate',
    short: 'Estimate',
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    dot: 'bg-blue-500',
    pillActive: 'bg-blue-100 text-blue-700 border-blue-200',
    order: 1,
    terminal: false,
    help: 'Someone who wants a price. Book the inspection, give the quote, follow up until they say yes or no.',
  },
  {
    key: 'job',
    label: 'Job',
    short: 'Job',
    bg: 'bg-violet-50',
    text: 'text-violet-600',
    badge: 'bg-violet-100 text-violet-700',
    dot: 'bg-violet-500',
    pillActive: 'bg-violet-100 text-violet-700 border-violet-200',
    order: 2,
    terminal: false,
    help: 'They said yes. The work is on the schedule.',
  },
  {
    key: 'completed',
    label: 'Completed',
    short: 'Completed',
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    badge: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    pillActive: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    order: 3,
    terminal: true,
    help: 'Work is done. Ask for a Google review.',
  },
  {
    key: 'lost',
    label: 'Lost',
    short: 'Lost',
    bg: 'bg-gray-50',
    text: 'text-gray-500',
    badge: 'bg-gray-100 text-gray-600',
    dot: 'bg-gray-400',
    pillActive: 'bg-gray-100 text-gray-700 border-gray-300',
    order: 4,
    terminal: true,
    help: 'Did not go ahead. Can be reopened any time.',
  },
]

export const STAGE_KEYS = PIPELINE_STAGES.map(s => s.key)
export const STAGE_BY_KEY = Object.fromEntries(PIPELINE_STAGES.map(s => [s.key, s]))

// Older records and history entries may still carry the 9 old stage names.
export const LEGACY_STAGE = {
  new: 'estimate', contacting: 'estimate', estimate_scheduled: 'estimate', estimate_sent: 'estimate',
  job_scheduled: 'job', in_progress: 'job', awaiting_payment: 'completed', complete: 'completed',
}
export const normalizeStage = (key) => LEGACY_STAGE[key] || (STAGE_BY_KEY[key] ? key : 'estimate')
export const getStage = (key) => STAGE_BY_KEY[normalizeStage(key)]
export const getStageLabel = (key) => getStage(key).label
export const isTerminal = (key) => getStage(key).terminal

export const TERMINAL_STAGES = ['completed', 'lost']
export const SALES_ACTIVE_STAGES = ['estimate', 'job']
export const REVENUE_PROJECTION_STAGES = ['estimate', 'job']

export const CLOSE_REASONS = ['Too expensive', 'Went with someone else', 'No response', 'Not ready yet', 'Doing it themselves', 'Other']

export const SERVICE_OPTIONS = ['Basement Waterproofing', 'Crawl Space Encapsulation', 'Crawl Space Repair', 'Crawl Space Waterproofing', 'Concrete Repair', 'Drainage', 'Foundation Repair', 'Other']

export const TIME_OPTIONS = [
  { value: '8:00 AM - 9:00 AM', label: '8-9 AM' }, { value: '9:00 AM - 10:00 AM', label: '9-10 AM' },
  { value: '10:00 AM - 11:00 AM', label: '10-11 AM' }, { value: '11:00 AM - 12:00 PM', label: '11-12 PM' },
  { value: '12:00 PM - 1:00 PM', label: '12-1 PM' }, { value: '1:00 PM - 2:00 PM', label: '1-2 PM' },
  { value: '2:00 PM - 3:00 PM', label: '2-3 PM' }, { value: '3:00 PM - 4:00 PM', label: '3-4 PM' },
  { value: '4:00 PM - 5:00 PM', label: '4-5 PM' },
]

// Tags shown as colored pills.
export const TAGS = {
  needs_follow_up: { label: 'Missed Follow-Up', cls: 'bg-red-50 text-red-700 ring-1 ring-red-100' },
  gone_cold: { label: 'Gone Cold', cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200' },
}

// ---------- Dates (Atlanta time) ----------
export function todayET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
}
export function addDaysET(n, from) {
  const base = from ? new Date(from + 'T12:00:00Z') : new Date(todayET() + 'T12:00:00Z')
  base.setUTCDate(base.getUTCDate() + n)
  return base.toISOString().slice(0, 10)
}
export function daysFromToday(dateStr) {
  if (!dateStr) return null
  return Math.round((new Date(dateStr + 'T12:00:00Z') - new Date(todayET() + 'T12:00:00Z')) / 864e5)
}
export function prettyDate(dateStr, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  if (!dateStr) return ''
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })
}
// "Today", "Tomorrow", "3 days overdue", "Thu, Dec 11"
export function followUpLabel(dateStr) {
  const d = daysFromToday(dateStr)
  if (d === null) return { text: 'No follow-up set', tone: 'bg-amber-50 text-amber-700' }
  if (d < 0) return { text: `${-d} ${d === -1 ? 'day' : 'days'} overdue`, tone: 'bg-red-50 text-red-700' }
  if (d === 0) return { text: 'Due today', tone: 'bg-amber-50 text-amber-700' }
  if (d === 1) return { text: 'Tomorrow', tone: 'bg-gray-100 text-gray-600' }
  return { text: prettyDate(dateStr), tone: 'bg-gray-100 text-gray-600' }
}

// ---------- Follow-up schedule ----------
// New estimates are due the day they come in. After each follow-up with no
// answer, the next one is 2 days, then 4, then 7 days out (index = tries so far).
// After the 4th try the estimate is tagged Gone Cold and checked every 2 weeks.
export const FOLLOW_UP_GAPS = [1, 2, 4, 7]
export const COLD_AFTER = 4
export const COLD_GAP = 14
export function nextFollowUpAfter(count) {
  if (count >= COLD_AFTER) return addDaysET(COLD_GAP)
  return addDaysET(FOLLOW_UP_GAPS[Math.min(count, FOLLOW_UP_GAPS.length - 1)])
}

// ---------- Where an estimate is in real life ----------
export function estimateStep(c) {
  if (!c) return null
  const quote = Number(c.quoted_amount) || 0
  if (quote > 0) return { key: 'quoted', label: `Quoted $${quote.toLocaleString('en-US')}`, cls: 'bg-indigo-50 text-indigo-700' }
  if (c.scheduled_date) {
    const d = daysFromToday(c.scheduled_date)
    if (d < 0) return { key: 'needs_quote', label: 'Inspected, Needs Quote', cls: 'bg-amber-50 text-amber-700' }
    if (d === 0) return { key: 'inspection', label: 'Inspection Today', cls: 'bg-cyan-50 text-cyan-700' }
    return { key: 'inspection', label: `Inspection ${prettyDate(c.scheduled_date, { month: 'short', day: 'numeric' })}`, cls: 'bg-cyan-50 text-cyan-700' }
  }
  return { key: 'needs_inspection', label: 'Needs Inspection', cls: 'bg-sky-50 text-sky-700' }
}

// The one thing to do next, shown on the record.
export function getRecommendedAction(stage, c) {
  if (!c) return null
  const s = normalizeStage(stage)
  if (s === 'estimate') {
    const step = estimateStep(c)
    const fu = daysFromToday(c.next_follow_up)
    if (step.key === 'needs_quote') return { text: 'The inspection happened but there is no price yet. Add the quote and send it.', urgency: 'high' }
    if (fu !== null && fu < 0) return { text: `Follow-up is ${-fu} ${fu === -1 ? 'day' : 'days'} late. Reach out today.`, urgency: 'high' }
    if (fu === 0) return { text: 'Follow-up due today.', urgency: 'high' }
    if (step.key === 'needs_inspection') return { text: 'Call and book the free inspection.', urgency: 'medium' }
    if (step.key === 'inspection') return { text: 'Inspection is booked. Send a reminder the day before.', urgency: 'low' }
    return { text: 'Quote is out. Keep following up until they decide.', urgency: 'medium' }
  }
  if (s === 'job') {
    const d = daysFromToday(c.job_date)
    if (d === null) return { text: 'Job has no date yet. Set one so the crew can be scheduled.', urgency: 'medium' }
    if (d < 0) return { text: 'Job date has passed. Mark it completed or move the date.', urgency: 'high' }
    if (d === 0) return { text: 'Job is today.', urgency: 'high' }
    return { text: `Job in ${d} ${d === 1 ? 'day' : 'days'}.`, urgency: 'low' }
  }
  if (s === 'completed') return { text: 'Done. Send the Google review text if you have not yet.', urgency: 'low' }
  return null
}

// ---------- Follow-up texts (written for a person to send) ----------
const first = (name) => (String(name || '').trim().split(/\s+/)[0] || 'there')
const service = (c) => (c.service_type && c.service_type !== 'Other' ? c.service_type.toLowerCase() : 'project')

export function followUpText(c) {
  const step = estimateStep(c)
  const n = first(c.name)
  if (step?.key === 'quoted') {
    return `Hey ${n}, this is Alex with Reliable Solutions Atlanta. Just checking in on the ${service(c)} estimate we sent over. Any questions I can answer, or would you like to get on the schedule?`
  }
  if (step?.key === 'needs_quote') {
    return `Hey ${n}, this is Alex with Reliable Solutions Atlanta. Thanks for having us out for the ${service(c)} inspection. I am putting your estimate together and will send it shortly.`
  }
  if (step?.key === 'inspection') {
    return `Hey ${n}, this is Alex with Reliable Solutions Atlanta. Just confirming your free ${service(c)} inspection on ${prettyDate(c.scheduled_date)}${c.scheduled_time ? ', ' + c.scheduled_time : ''}. Reply here if you need to change the time.`
  }
  return `Hey ${n}, this is Alex with Reliable Solutions Atlanta. Following up on your ${service(c)} request. When is a good time for us to come out for your free inspection?`
}

export function jobConfirmText(c) {
  return `Hey ${first(c.name)}, this is Alex with Reliable Solutions Atlanta. Your ${service(c)} job is booked for ${prettyDate(c.job_date)}${c.job_time ? ', ' + c.job_time : ''}. We will text you the day before. Thank you for choosing us!`
}
