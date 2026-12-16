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

import { firstNameFrom } from './reviews'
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

export const CLOSE_REASONS = ['Too expensive', 'Went with someone else', 'No response', 'Not ready yet', 'Doing it themselves', 'Wrong number', 'Outside our area', 'Other']

export const SERVICE_OPTIONS = ['Basement Waterproofing', 'Crawl Space Encapsulation', 'Crawl Space Repair', 'Crawl Space Waterproofing', 'Concrete Repair', 'Crack Injection', 'Drainage', 'Foundation Repair', 'Mold Remediation', 'Other']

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
  needs_review: { label: 'Needs Review', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100' },
  thumbtack_review: { label: 'Ask Thumbtack Review', cls: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100' },
}

// ---------- Dates (Atlanta time) ----------
export function todayET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
}
// A lead nobody has reached yet: came in the last 14 days, never texted,
// called or followed up. These sit in their own New Leads list so a fresh
// website lead never gets buried under older follow-ups.
export const NEW_LEAD_DAYS = 14
export function isNewLead(c, today = todayET()) {
  if (normalizeStage(c?.status) !== 'estimate') return false
  if (c.last_contacted_at || (c.followup_count || 0) > 0) return false
  if ((c.tags || []).includes('needs_follow_up') || (c.tags || []).includes('gone_cold')) return false
  const came = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(c.created_at || 0))
  return came >= addDaysET(-NEW_LEAD_DAYS, today)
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
// The estimate visit is the only real step before a yes. A price is optional.
export function estimateStep(c) {
  if (!c) return null
  if (c.scheduled_date) {
    const d = daysFromToday(c.scheduled_date)
    if (d < 0) return { key: 'quoted', label: 'Estimate Given', cls: 'bg-indigo-50 text-indigo-700' }
    if (d === 0) return { key: 'inspection', label: 'Estimate Today', cls: 'bg-cyan-50 text-cyan-700' }
    return { key: 'inspection', label: `Estimate ${prettyDate(c.scheduled_date, { month: 'short', day: 'numeric' })}`, cls: 'bg-cyan-50 text-cyan-700' }
  }
  // A price or written scope on file means they already have an estimate.
  if (Number(c.quoted_amount) > 0 || scopeOf(c)) return { key: 'quoted', label: 'Estimate Given', cls: 'bg-indigo-50 text-indigo-700' }
  return { key: 'needs_inspection', label: 'Estimate Not Scheduled', cls: 'bg-sky-50 text-sky-700' }
}

// When the work should be done (the finish date, or the start for a one-day job).
export const jobDoneBy = (c) => c?.job_end_date || c?.job_date || null
// A booked job whose finish date has come: time to ask "is this job done?"
export function needsDoneCheck(c, today = todayET()) {
  const end = jobDoneBy(c)
  return normalizeStage(c?.status) === 'job' && !!end && end <= today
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
    if (step.key === 'needs_inspection') return { text: 'Call and schedule the free estimate.', urgency: 'medium' }
    if (step.key === 'inspection') return { text: 'Estimate is scheduled. Send a reminder the day before.', urgency: 'low' }
    return { text: 'They have the estimate. Keep checking in until they decide.', urgency: 'medium' }
  }
  if (s === 'job') {
    const d = daysFromToday(c.job_date)
    if (d === null) return { text: 'Job has no date yet. Set one so the crew can be scheduled.', urgency: 'medium' }
    if (d < 0) return { text: 'Job date has passed. Mark it completed or move the date.', urgency: 'high' }
    if (d === 0) return { text: 'Job is today.', urgency: 'high' }
    return { text: `Job in ${d} ${d === 1 ? 'day' : 'days'}.`, urgency: 'low' }
  }
  if (s === 'completed') {
    if ((c.tags || []).includes('thumbtack_review')) return { text: 'Job is done. Ask for a review in the Thumbtack chat and mark the job Done there.', urgency: 'medium' }
    if ((c.tags || []).includes('needs_review')) return { text: digitsOnly(c.phone).length === 10 && !/^0+$/.test(digitsOnly(c.phone)) ? 'Job is done. Send the Google review text.' : 'Job is done. No phone on file, so email the Google review link.', urgency: 'medium' }
    return { text: 'Done. Send the Google review text if you have not yet.', urgency: 'low' }
  }
  return null
}

const digitsOnly = (p) => String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')

// ---------- Follow-up texts (written for a person to send) ----------
const first = (name, email) => firstNameFrom(name, email) || 'there'
const service = (c) => (c.service_type && c.service_type !== 'Other' ? c.service_type.toLowerCase() : 'project')
// What the estimate covers, ready to drop into a sentence ("the estimate we sent for the ...").
export function scopeOf(c) {
  const s = String(c?.scope_of_work || '').trim().replace(/[.\s]+$/, '')
  if (!s) return ''
  const t = s.replace(/^the\s+/i, '')
  return t.charAt(0).toLowerCase() + t.slice(1)
}
// "the estimate we sent over for the crawl space encapsulation" or "the crawl space encapsulation estimate"
const estimatePhrase = (c) => (scopeOf(c) ? `the estimate we sent over for the ${scopeOf(c)}` : `the ${service(c)} estimate we sent over`)
// What gets pasted into the Thumbtack chat once a Thumbtack job is finished.
export const THUMBTACK_REVIEW_TEXT = 'Hey {first_name}, thanks again for choosing Reliable Solutions Atlanta! If you have a minute, would you leave us a quick review here on Thumbtack? It really helps a small local business like ours.'

// Fills {first_name}, {name}, {scope} and {service} in a saved template.
export function fillTemplate(body, c) {
  const n = first(c?.name, c?.email)
  const scope = scopeOf(c) || service(c || {})
  return String(body || '').replace(/\{first_name\}/gi, n).replace(/\{name\}/gi, n).replace(/\{scope\}/gi, scope).replace(/\{scope_of_work\}/gi, scope).replace(/\{service(_type)?\}/gi, service(c || {}))
}

export function followUpText(c) {
  const step = estimateStep(c)
  const n = first(c.name, c.email)
  if (step?.key === 'quoted') {
    return `Hey ${n}, this is Alex with Reliable Solutions Atlanta. Just checking in on ${estimatePhrase(c)}. Any questions I can answer, or would you like to get on the schedule?`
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
  return `Hey ${first(c.name, c.email)}, this is Alex with Reliable Solutions Atlanta. Your ${service(c)} job is booked for ${prettyDate(c.job_date)}${c.job_time ? ', ' + c.job_time : ''}. We will text you the day before. Thank you for choosing us!`
}

// ---------- Text templates by situation ----------
// What the Text window offers, most fitting first. Each one is only a starting
// point: the person reads it, edits it and sends it. followUp: true means
// sending it also counts as a follow-up try on an open estimate.
export function textTemplatesFor(c) {
  if (!c) return []
  const n = first(c.name, c.email)
  const me = 'this is Alex with Reliable Solutions Atlanta'
  const stage = normalizeStage(c.status)
  const step = stage === 'estimate' ? estimateStep(c) : null
  const out = []
  const add = (key, label, body, followUp = false) => out.push({ key, label, body, followUp })

  if (stage === 'estimate') {
    const cold = (c.tags || []).includes('gone_cold')
    const missed = (c.tags || []).includes('needs_follow_up')
    // Missed follow-up = Alex already went out and gave an estimate, and nobody
    // checked back. A plain check-in on that estimate, no apology.
    if (missed) add('missed', 'Estimate Check-In', `Hey ${n}, ${me}. We had previously given you an estimate for ${scopeOf(c) ? 'the ' + scopeOf(c) : service(c) === 'project' ? 'your project' : 'your ' + service(c) + ' project'}, and I wanted to check in and see if you ever got that taken care of or if it's something you're still needing help with?`, true)
    add('follow_up', step?.key === 'quoted' ? 'Quote Check-In' : step?.key === 'inspection' ? 'Inspection Reminder' : step?.key === 'needs_quote' ? 'Quote Coming' : 'Follow-Up', followUpText(c), true)
    if (step?.key === 'needs_inspection') add('book', 'Offer Times', `Hey ${n}, ${me}. We have openings this week for your free ${service(c)} inspection. What day works best for you, morning or afternoon?`, true)
    if (step?.key === 'quoted') add('decide', 'Ready To Schedule?', `Hey ${n}, ${me}. Our schedule is filling up for the next few weeks. If you would like to move forward on the ${scopeOf(c) || service(c) + ' work'}, just reply here and I will get you a date.`, true)
    add('missed_call', 'Missed Your Call', `Hey ${n}, ${me}. I just tried giving you a call about your ${service(c)} request. Text back here whenever is easiest for you.`, true)
    if (cold) add('last', 'Last Check-In', `Hey ${n}, ${me}. Just one last check-in on ${step?.key === 'quoted' ? estimatePhrase(c) : `your ${service(c)} project`}. If the timing is not right, no problem at all. Reply anytime and we will be here to help.`, true)
  } else if (stage === 'job') {
    add('confirm', 'Job Confirmation', jobConfirmText(c))
    if (c.job_date) add('reminder', 'Day Before Reminder', `Hey ${n}, ${me}. Reminder that our crew is coming tomorrow${c.job_time ? ', ' + c.job_time : ''} for your ${service(c)} job. Reply here if anything changes.`)
    add('on_way', 'On Our Way', `Hey ${n}, ${me}. Our crew is on the way now for your ${service(c)} job and should be there shortly.`)
    add('schedule', 'Pick A Date', `Hey ${n}, ${me}. Thanks for moving forward with us! What dates work best for your ${service(c)} job?`)
  } else if (stage === 'completed') {
    add('thanks', 'Thank You', `Hey ${n}, ${me}. Thank you again for choosing us for your ${service(c)} work. If anything comes up, just text us here.`)
    add('check', 'Check In', `Hey ${n}, ${me}. Just checking in to make sure everything is holding up great since we finished your ${service(c)} work. Let us know if you need anything.`)
  } else {
    add('reach', 'Check Back In', `Hey ${n}, ${me}. Wanted to check back in on your ${service(c)} project. If you are still looking to get it done, we would be glad to help.`)
  }
  return out
}
