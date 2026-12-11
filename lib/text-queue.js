// Scheduled texts: a list of follow-ups or review requests that go out one at
// a time, spread across the rest of the day, instead of all at once.
//
// Why spread them out: every text goes through RSA's AI receptionist number
// (VoiceAI Connect). Carriers watch for numbers that fire a burst of texts in a
// few seconds, so a batch here goes out at uneven gaps, only between 9:30am and
// 8:30pm Atlanta time, and anything that does not fit today rolls to the next
// day (Sundays skipped). Each text is personal (name, the job), never a blast.
//
// The sending itself happens in /api/cron/text-queue, which a database job
// wakes every 2 minutes while something is due.

import { textTemplatesFor, normalizeStage } from './pipeline'
import { DEFAULT_REVIEW_LINK, formatPhoneForSms, personalizeMessage, phoneKey } from './reviews'
import { newLinkCode, trackedUrl, swapReviewLink } from './review-tracking'

export const TZ = 'America/New_York'
const DAY_START = 9 * 60 + 30   // 9:30am
const DAY_END = 20 * 60 + 30    // 8:30pm
const NEXT_DAY_START = 10 * 60  // rollover days start at 10am
const MIN_GAP = 4               // minutes between two texts, at the least
const MAX_GAP = 35              // and at the most (a short list finishes sooner)
const CLEAR = 3                 // stay this many minutes away from texts already scheduled

const DEFAULT_REVIEW_TEMPLATE = 'Hi {first_name}, thank you for choosing Reliable Solutions Atlanta! If you have a minute, a quick Google review would mean a lot to our team: {link}'
export const DEFAULT_REMINDER_TEMPLATE = "Hey {first_name}, Alex here with Reliable Solutions Atlanta. Hope all has been well! If you have a spare minute, we'd really appreciate a quick Google review about your experience working with us.\n{link}"

// ---------- Atlanta wall clock <-> real time ----------
function etParts(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(date).map(x => [x.type, x.value]))
  return { ymd: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday }
}

// "2026-12-10" + 870 minutes (2:30pm) in Atlanta -> Date
function etToDate(ymd, minutes) {
  const [y, m, d] = ymd.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  const shown = etParts(new Date(guess))
  const [sy, sm, sd] = shown.ymd.split('-').map(Number)
  const shownUtc = Date.UTC(sy, sm - 1, sd, Math.floor(shown.minutes / 60), shown.minutes % 60)
  return new Date(guess + (guess - shownUtc))
}

function nextYmd(ymd) {
  const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1)
  return t.toISOString().slice(0, 10)
}
const isSunday = (ymd) => new Date(ymd + 'T12:00:00Z').getUTCDay() === 0

export function formatET(date) {
  return new Date(date).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })
}

// ---------- Send times ----------
// n send times, spread across what is left of today, then the next days.
// `busy` = times already scheduled (any list), so two lists never collide.
export function planSendTimes(n, busy = [], now = new Date()) {
  const taken = busy.map(t => new Date(t).getTime())
  const out = []
  let ymd = etParts(now).ymd
  let first = true
  let guard = 0
  while (out.length < n && guard++ < 14) {
    if (!first && isSunday(ymd)) { ymd = nextYmd(ymd); continue }
    const nowMin = first ? etParts(now).minutes + 3 : 0
    const start = first ? Math.max(DAY_START, nowMin) : NEXT_DAY_START
    const end = DAY_END
    first = false
    if (end - start >= MIN_GAP) {
      const left = n - out.length
      const fit = Math.floor((end - start) / MIN_GAP)
      const count = Math.min(left, fit)
      const gap = Math.min(MAX_GAP, Math.max(MIN_GAP, (end - start) / count))
      for (let i = 0; i < count; i++) {
        // An uneven gap: somewhere in the first 70% of this text's slot.
        let m = start + i * gap + Math.random() * gap * 0.7
        let t = etToDate(ymd, Math.round(m)).getTime()
        let tries = 0
        while (taken.some(x => Math.abs(x - t) < CLEAR * 60000) && tries++ < 20) t += CLEAR * 60000
        if (etParts(new Date(t)).minutes > DAY_END) t = etToDate(ymd, DAY_END).getTime() - Math.round(Math.random() * 10) * 60000
        taken.push(t)
        out.push(new Date(t))
      }
    }
    ymd = nextYmd(ymd)
  }
  return out.sort((a, b) => a - b)
}

// When the receptionist says it is outside texting hours, the next good time.
export function nextMorning(now = new Date()) {
  let ymd = etParts(now).ymd
  if (etParts(now).minutes >= NEXT_DAY_START) ymd = nextYmd(ymd)
  while (isSunday(ymd)) ymd = nextYmd(ymd)
  return etToDate(ymd, NEXT_DAY_START + Math.round(Math.random() * 40))
}

// ---------- Who gets what ----------
const realEmail = (e) => (e && e !== 'noemail@placeholder.com' ? String(e).toLowerCase().trim() : null)

export async function reviewSettings(supabase) {
  const { data } = await supabase.from('rsa_review_settings').select('review_link, message_template, reminder_on, reminder_days, reminder_template').eq('id', 1).maybeSingle()
  return {
    link: data?.review_link || DEFAULT_REVIEW_LINK,
    template: data?.message_template || DEFAULT_REVIEW_TEMPLATE,
    reminderOn: data ? data.reminder_on !== false : true,
    reminderDays: Math.min(14, Math.max(1, Number(data?.reminder_days) || 3)),
    reminderTemplate: data?.reminder_template || DEFAULT_REMINDER_TEMPLATE,
  }
}

// ---------- Review reminder ----------
// One reminder, a few days after the review text, at a normal daytime hour
// (10:30am to 5:30pm Atlanta time, never Sunday). The processor checks again
// right before it goes out and skips it if they opened the link, texted back,
// were marked as reviewed, or got a newer review text.
export function reminderSendAt(days, from = new Date()) {
  let ymd = etParts(from).ymd
  for (let i = 0; i < days; i++) ymd = nextYmd(ymd)
  while (isSunday(ymd)) ymd = nextYmd(ymd)
  return etToDate(ymd, 10 * 60 + 30 + Math.round(Math.random() * 7 * 60))
}

// Call right after a review text went out. Replaces any reminder still waiting
// for this phone, so a resend never ends up with two.
export async function queueReminder(supabase, { settings, requestId, code, name, email, phone, contactId = null, prospectId = null, createdBy = null }) {
  if (!requestId || !code || !phone) return null
  const s = settings || await reviewSettings(supabase)
  await supabase.from('rsa_text_queue').update({ status: 'cancelled', error: 'A newer review text went out' })
    .eq('kind', 'review_reminder').eq('phone', phone).eq('status', 'scheduled')
  if (!s.reminderOn) return null
  const body = personalizeMessage(s.reminderTemplate, { name, email, link: trackedUrl(code) })
  const sendAt = reminderSendAt(s.reminderDays)
  const { data } = await supabase.from('rsa_text_queue').insert([{
    batch_id: globalThis.crypto.randomUUID(), kind: 'review_reminder', contact_id: contactId, prospect_id: prospectId,
    name, phone, body, send_at: sendAt.toISOString(), status: 'scheduled', created_by: createdBy,
    link_code: code, review_request_id: requestId,
  }]).select('id').single()
  return data ? { id: data.id, send_at: sendAt } : null
}

// The text each person would get, or why they are left out.
// Returns { items: [{ contact_id, name, phone, body, scope }], skipped: [{ contact_id, name, reason }] }
export async function buildBatch(supabase, kind, ids) {
  const { data: rows } = await supabase.from('contact_submissions').select('*').in('id', ids)
  const byId = new Map((rows || []).map(r => [r.id, r]))
  const items = []
  const skipped = []

  const phones = (rows || []).map(r => formatPhoneForSms(r.phone)).filter(Boolean)
  const queued = new Set()
  if (phones.length) {
    const { data: q } = await supabase.from('rsa_text_queue').select('phone, kind').in('phone', phones).in('status', ['scheduled', 'sending'])
    for (const r of q || []) if (r.kind === kind) queued.add(r.phone)
  }
  const reviewed = new Set()
  let settings = null
  if (kind === 'review') {
    settings = await reviewSettings(supabase)
    if (phones.length) {
      const { data: prior } = await supabase.from('rsa_review_requests').select('phone_snapshot').in('phone_snapshot', phones).eq('status', 'sent')
      for (const r of prior || []) reviewed.add(r.phone_snapshot)
    }
  }

  const seen = new Set()
  for (const id of ids) {
    const c = byId.get(id)
    if (!c) continue
    const to = formatPhoneForSms(c.phone)
    const stage = normalizeStage(c.status)
    let reason = null
    if (c.source === 'thumbtack') reason = 'Thumbtack lead, reply in Thumbtack'
    else if (!to || /^\+10+$/.test(to)) reason = 'No phone, email them instead'
    else if (kind === 'follow_up' && stage !== 'estimate') reason = 'Not an open estimate'
    else if (kind === 'review' && stage !== 'completed') reason = 'Job not completed'
    else if (kind === 'review' && reviewed.has(to)) reason = 'Already got a review text'
    else if (queued.has(to)) reason = 'Already scheduled'
    else if (seen.has(to)) reason = 'Same phone as someone above'
    if (reason) { skipped.push({ contact_id: c.id, name: c.name, reason }); continue }
    seen.add(to)
    // Review texts carry their own tracked link (see lib/review-tracking.js).
    const code = kind === 'review' ? newLinkCode() : null
    const body = kind === 'review'
      ? swapReviewLink(personalizeMessage(settings.template, { name: c.name, email: c.email, link: trackedUrl(code) }), settings.link, trackedUrl(code))
      : (textTemplatesFor(c)[0]?.body || '')
    items.push({ contact_id: c.id, name: c.name, phone: to, body, scope: c.scope_of_work || null, link_code: code })
  }
  return { items, skipped }
}

// The Contacts-list person for a customer (review history lives there).
export async function prospectFor(supabase, c) {
  const email = realEmail(c.email)
  const key = phoneKey(c.phone)
  if (email) {
    const { data } = await supabase.from('rsa_prospects').select('id').ilike('email', email).limit(1).maybeSingle()
    if (data) return data.id
  }
  if (key) {
    const { data } = await supabase.from('rsa_prospects').select('id, phone').not('phone', 'is', null).limit(3000)
    const hit = (data || []).find(p => phoneKey(p.phone) === key)
    if (hit) return hit.id
  }
  const { data: made } = await supabase.from('rsa_prospects').insert([{
    name: c.name, email, phone: key || null, address: c.address || null, area: c.service_type || null,
    source: 'manual', status: 'new', is_customer: true,
  }]).select('id').single()
  return made?.id || null
}
