import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
import { todayET, addDaysET, nextFollowUpAfter, COLD_AFTER, SERVICE_OPTIONS, normalizeStage } from '../../../../lib/pipeline'
import { DEFAULT_REVIEW_LINK, formatPhoneForSms } from '../../../../lib/reviews'

// Every step of the Estimate -> Job -> Completed flow goes through here, so each
// step updates the record, its follow-up date and the history the same way
// no matter which page it was clicked from.
//
// POST { action, id, ...fields }
//   create          new estimate entered by hand
//   follow_up       logged a text / call; schedules the next follow-up
//   book_inspection inspection date and time
//   quote           price given; follow-up in 2 days
//   snooze          pick the next follow-up date yourself
//   convert_to_job  they said yes; creates the job (and crew) on the schedule
//   update_job      move the job date or price
//   complete        job done; marks them a past customer for review texts
//   lost            did not go ahead, with a reason
//   reopen          back to an open estimate, follow-up today
//   text_sent       a text went out from the Text window (counts as a follow-up when asked)
//   review_info     what the Review Text window needs: message, link, last one sent
//   review_sent     note a review text on the history
//   thumbtack_review_asked  Review ask pasted into the Thumbtack chat (clears the reminder)
//   call_started    Call was tapped: logged, and the call result is now owed
//   call_logged     Result of a call on a job / completed / lost record
//   call_cancelled  Tapped Call but did not call after all
//   find_by_phone   The record for a phone number (Inbox call button)
//   update_info     name, phone, email, service, address, scope of work, notes, assigned to
//   resolve_prospect  { prospect_id } -> the record for that person (old Contacts links)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const SELECT = '*, assigned_user:rsa_users!contact_submissions_assigned_to_fkey(id, name, username)'
const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')
const clean = (v, n = 500) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null)
const money = (v) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(String(v).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}
const validDate = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null)

function allowed(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.contacts === true
}

async function log(contact_id, action, { old_value = null, new_value = null, note = null } = {}) {
  await supabase.from('rsa_activity_log').insert([{ contact_id, action, old_value, new_value, note }])
}

const withoutTags = (tags, remove) => (tags || []).filter(t => !remove.includes(t))

// Keep the Contacts list in step: one contact per person, matched by phone or email.
async function ensureProspect(c, { customer = false } = {}) {
  const phone = digits(c.phone)
  const email = c.email ? String(c.email).toLowerCase().trim() : null
  let existing = null
  if (email) {
    const { data } = await supabase.from('rsa_prospects').select('id, is_customer, address').ilike('email', email).limit(1).maybeSingle()
    existing = data
  }
  if (!existing && phone.length === 10) {
    const { data } = await supabase.from('rsa_prospects').select('id, is_customer, address, phone').not('phone', 'is', null).limit(2000)
    existing = (data || []).find(p => digits(p.phone) === phone) || null
  }
  if (existing) {
    const updates = {}
    if (customer && !existing.is_customer) updates.is_customer = true
    if (!existing.address && c.address) updates.address = c.address
    if (Object.keys(updates).length) await supabase.from('rsa_prospects').update(updates).eq('id', existing.id)
    return existing.id
  }
  const { data: created } = await supabase.from('rsa_prospects').insert([{
    name: c.name, email, phone: phone || null, address: c.address || null,
    area: c.service_type || null, source: c.source === 'website' ? 'website' : 'manual',
    status: 'new', is_customer: customer,
  }]).select('id').single()
  return created?.id || null
}

export async function POST(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!allowed(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const body = await request.json()
    const { action, id } = body

    // ---------- Create ----------
    if (action === 'create') {
      const name = clean(body.name, 120)
      if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 })
      const service = clean(body.service_type, 80)
      const row = {
        name,
        phone: digits(body.phone) || '0000000000',
        email: clean(body.email, 200) || 'noemail@placeholder.com',
        address: clean(body.address, 300),
        service_type: service && SERVICE_OPTIONS.includes(service) ? service : (service || 'Other'),
        notes: clean(body.notes, 4000),
        scope_of_work: clean(body.scope_of_work, 300),
        status: 'estimate',
        source: body.just_called ? 'phone' : 'admin',
        scheduled_date: validDate(body.scheduled_date),
        scheduled_time: clean(body.scheduled_time, 40),
        quoted_amount: money(body.quoted_amount),
        next_follow_up: validDate(body.next_follow_up) || todayET(),
        tags: Array.isArray(body.tags) ? body.tags.filter(t => typeof t === 'string').slice(0, 5) : [],
        assigned_to: body.assigned_to || null,
      }
      const { data, error } = await supabase.from('contact_submissions').insert([row]).select(SELECT).single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      await log(data.id, 'created', { new_value: 'estimate', note: `${body.just_called ? 'They called in. ' : ''}Added by ${auth.user.name || 'team'}` })
      try { await ensureProspect({ ...data, phone: row.phone === '0000000000' ? null : row.phone, email: row.email === 'noemail@placeholder.com' ? null : row.email }) } catch {}
      return NextResponse.json({ success: true, data })
    }

    // ---------- Old Contacts links: find this person's record ----------
    if (action === 'resolve_prospect') {
      const { data: p } = await supabase.from('rsa_prospects').select('*').eq('id', body.prospect_id).maybeSingle()
      if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 })
      const phone = digits(p.phone)
      const email = p.email ? String(p.email).toLowerCase().trim() : null
      const { data: subs } = await supabase.from('contact_submissions').select('id, phone, email, status, created_at').order('created_at', { ascending: false }).limit(5000)
      const matches = (subs || []).filter(s => (phone.length === 10 && digits(s.phone) === phone) || (email && String(s.email || '').toLowerCase() === email))
      const best = matches.find(s => !['lost', 'completed'].includes(normalizeStage(s.status))) || matches[0]
      if (best) return NextResponse.json({ success: true, id: best.id })
      const { data: made, error: mErr } = await supabase.from('contact_submissions').insert([{
        name: p.name, phone: phone || '0000000000', email: email || 'noemail@placeholder.com', address: p.address || null,
        service_type: p.area && SERVICE_OPTIONS.includes(p.area) ? p.area : 'Other', notes: p.notes || null,
        status: p.is_customer ? 'completed' : 'estimate', source: p.source || 'manual', next_follow_up: null,
      }]).select('id').single()
      if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 })
      return NextResponse.json({ success: true, id: made.id })
    }

    // ---------- The record for a phone number (Inbox call button) ----------
    if (action === 'find_by_phone') {
      const want = digits(body.phone)
      if (want.length !== 10) return NextResponse.json({ success: true, data: null })
      const { data: subs } = await supabase.from('contact_submissions').select(SELECT).order('created_at', { ascending: false }).limit(5000)
      const matches = (subs || []).filter(s => digits(s.phone) === want)
      const best = matches.find(s => !['lost', 'completed'].includes(normalizeStage(s.status))) || matches[0] || null
      return NextResponse.json({ success: true, data: best })
    }

    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
    const { data: c, error: getErr } = await supabase.from('contact_submissions').select('*').eq('id', id).single()
    if (getErr || !c) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    let update = {}
    let result = {}

    // Logs one follow-up try and sets the next date.
    async function followUp() {
      {
        const method = ['text', 'call_no_answer', 'voicemail', 'talked', 'email', 'in_person'].includes(body.method) ? body.method : 'text'
        const count = (c.followup_count || 0) + 1
        let tags = withoutTags(c.tags, ['needs_follow_up'])
        if (method === 'talked') tags = withoutTags(tags, ['gone_cold'])
        else if (count >= COLD_AFTER && !tags.includes('gone_cold')) tags = [...tags, 'gone_cold']
        const next = validDate(body.next_follow_up) || (method === 'talked' ? addDaysET(2) : nextFollowUpAfter(count))
        update = { followup_count: count, last_follow_up_at: new Date().toISOString(), last_contacted_at: new Date().toISOString(), next_follow_up: next, tags, call_pending_at: null }
        await log(id, 'follow_up', { new_value: method, note: clean(body.note, 1600) })
        const { data, error } = await supabase.from('contact_submissions').update(update).eq('id', id).select(SELECT).single()
        if (error) return NextResponse.json({ error: error.message }, { status: 500 })
        return NextResponse.json({ success: true, data, next_follow_up: next })
      }
    }

    // Any real result clears "call result needed".
    const CLEARS_CALL = ['text_sent', 'book_inspection', 'quote', 'snooze', 'convert_to_job', 'complete', 'lost', 'reopen', 'call_logged', 'call_cancelled']

    switch (action) {
      // ---------- Calls ----------
      case 'call_started': {
        // A dial is not contact yet; the result (talked, no answer...) is what counts.
        // Until it is logged the record shows "Call Result Needed".
        update = { call_pending_at: new Date().toISOString() }
        if (normalizeStage(c.status) === 'estimate' && !c.next_follow_up) update.next_follow_up = todayET()
        await log(id, 'call_started', { note: `Called by ${auth.user.name || 'team'}` })
        break
      }

      case 'call_logged': {
        const outcome = ['talked', 'call_no_answer', 'voicemail'].includes(body.outcome) ? body.outcome : 'talked'
        update = { last_contacted_at: new Date().toISOString() }
        await log(id, 'call', { new_value: outcome, note: clean(body.note, 1600) })
        break
      }

      case 'call_cancelled': {
        update = {}
        await log(id, 'call_cancelled', { note: 'Tapped Call but did not call' })
        break
      }

      // ---------- Follow-up logged ----------
      case 'text_sent': {
        const text = clean(body.body, 1600)
        if (body.follow_up && normalizeStage(c.status) === 'estimate') { body.method = 'text'; body.note = text; return await followUp() }
        update = { last_contacted_at: new Date().toISOString() }
        await log(id, 'sms_sent', { note: text })
        break
      }

      case 'review_info': {
        const prospectId = await ensureProspect(c.email === 'noemail@placeholder.com' ? { ...c, email: null } : c, { customer: normalizeStage(c.status) === 'completed' })
        const [{ data: settings }, sentRes] = await Promise.all([
          supabase.from('rsa_review_settings').select('review_link, message_template').eq('id', 1).maybeSingle(),
          formatPhoneForSms(c.phone)
            ? supabase.from('rsa_review_requests').select('created_at').eq('phone_snapshot', formatPhoneForSms(c.phone)).eq('status', 'sent').order('created_at', { ascending: false }).limit(1)
            : Promise.resolve({ data: [] }),
        ])
        return NextResponse.json({
          success: true,
          prospect_id: prospectId,
          review_link: settings?.review_link || DEFAULT_REVIEW_LINK,
          message_template: settings?.message_template || 'Hi {first_name}, thank you for choosing Reliable Solutions Atlanta! If you have a minute, a quick Google review would mean a lot to our team: {link}',
          last_sent_at: sentRes.data?.[0]?.created_at || null,
        })
      }

      // ---------- Contact details edited on the record page ----------
      case 'update_info': {
        const has = (k) => Object.prototype.hasOwnProperty.call(body, k)
        if (has('name')) { const n = clean(body.name, 120); if (!n) return NextResponse.json({ error: 'Name is required' }, { status: 400 }); update.name = n }
        if (has('phone')) { const p = digits(body.phone); if (p && p.length !== 10) return NextResponse.json({ error: 'Phone needs 10 digits' }, { status: 400 }); update.phone = p || '0000000000' }
        if (has('email')) update.email = clean(body.email, 200) || 'noemail@placeholder.com'
        if (has('service_type')) update.service_type = clean(body.service_type, 80) || 'Other'
        if (has('address')) update.address = clean(body.address, 300)
        if (has('scope_of_work')) update.scope_of_work = clean(body.scope_of_work, 300)
        if (has('notes')) update.notes = typeof body.notes === 'string' ? body.notes.slice(0, 8000) : null
        if (has('assigned_to') && auth.user.role === 'admin') update.assigned_to = body.assigned_to || null
        if (!Object.keys(update).length) return NextResponse.json({ success: true, data: c })
        if (update.phone || update.email || update.address) {
          const merged = { ...c, ...update }
          try { await ensureProspect({ ...merged, phone: merged.phone === '0000000000' ? null : merged.phone, email: merged.email === 'noemail@placeholder.com' ? null : merged.email }) } catch {}
        }
        break
      }

      case 'review_sent': {
        await log(id, 'review_request_sent', { note: clean(body.body, 1600) })
        update = { last_contacted_at: new Date().toISOString(), tags: withoutTags(c.tags, ['needs_review']) }
        break
      }

      case 'follow_up': return await followUp()


      // ---------- Inspection booked ----------
      case 'book_inspection': {
        const date = validDate(body.scheduled_date)
        if (!date) return NextResponse.json({ error: 'Pick the inspection date' }, { status: 400 })
        // Follow up the day after the inspection to get the price out.
        update = { scheduled_date: date, scheduled_time: clean(body.scheduled_time, 40), next_follow_up: addDaysET(1, date), tags: withoutTags(c.tags, ['needs_follow_up', 'gone_cold']) }
        await log(id, 'inspection_booked', { new_value: date, note: clean(body.scheduled_time, 40) })
        break
      }

      // ---------- Quote given ----------
      case 'quote': {
        const amount = money(body.quoted_amount)
        if (!amount) return NextResponse.json({ error: 'Enter the quote amount' }, { status: 400 })
        update = { quoted_amount: amount, next_follow_up: validDate(body.next_follow_up) || addDaysET(2), tags: withoutTags(c.tags, ['needs_follow_up']) }
        await log(id, 'quote_given', { new_value: String(amount), note: clean(body.note, 1000) })
        break
      }

      // ---------- Pick the next follow-up yourself ----------
      case 'snooze': {
        const date = validDate(body.next_follow_up)
        if (!date) return NextResponse.json({ error: 'Pick a date' }, { status: 400 })
        update = { next_follow_up: date }
        await log(id, 'follow_up_moved', { new_value: date, note: clean(body.note, 1000) })
        break
      }

      // ---------- Won: becomes a job ----------
      case 'convert_to_job': {
        const jobDate = validDate(body.job_date)
        // When the work should be done. Same day as the start when not given.
        const endDate = validDate(body.job_end_date) || jobDate
        const amount = money(body.job_amount) ?? (Number(c.quoted_amount) || null)
        update = {
          status: 'job', job_date: jobDate, job_end_date: endDate && jobDate && endDate < jobDate ? jobDate : endDate, job_time: clean(body.job_time, 40), job_amount: amount,
          next_follow_up: null, tags: withoutTags(c.tags, ['needs_follow_up', 'gone_cold']),
        }
        // Put it on the crew schedule.
        let jobId = c.job_id
        if (!jobId) {
          const { data: job } = await supabase.from('rsa_jobs').insert([{
            address: c.address || c.name, client: c.name, notes: c.service_type || null, description: c.service_type || null,
            date_start: jobDate, date_end: update.job_end_date, status: 'active',
            labor: 0, material: 0, gas: 0, misc: 0, revenue: amount || 0, taxes: 0, payment_method: null,
          }]).select('id').single()
          jobId = job?.id || null
        } else {
          await supabase.from('rsa_jobs').update({ date_start: jobDate, date_end: update.job_end_date, revenue: amount || 0, status: 'active' }).eq('id', jobId)
        }
        if (jobId) {
          update.job_id = jobId
          for (const m of (Array.isArray(body.crew) ? body.crew : []).slice(0, 12)) {
            if (m?.user_id) await supabase.from('rsa_job_crew').upsert({ job_id: jobId, user_id: m.user_id, role: m.role || 'crew', assigned_by: auth.user.id }, { onConflict: 'job_id,user_id' })
          }
        }
        await log(id, 'status_change', { old_value: c.status, new_value: 'job', note: [jobDate ? `Work starts ${jobDate}` : 'No start date yet', update.job_end_date && update.job_end_date !== jobDate ? `done by ${update.job_end_date}` : null, amount ? `$${amount.toLocaleString('en-US')}` : null].filter(Boolean).join(', ') })
        result.job_id = jobId
        break
      }

      case 'update_job': {
        // Only the dates that were sent change (the "Not Yet" button sends just the finish date).
        update = {}
        if (body.job_date !== undefined) { update.job_date = body.job_date === null ? null : validDate(body.job_date); update.job_time = clean(body.job_time, 40) }
        if (body.job_end_date !== undefined) update.job_end_date = body.job_end_date === null ? null : validDate(body.job_end_date)
        if (body.job_amount !== undefined) update.job_amount = money(body.job_amount)
        const start = update.job_date !== undefined ? update.job_date : c.job_date
        let end = update.job_end_date !== undefined ? update.job_end_date : c.job_end_date
        if (start && (!end || end < start)) end = start
        update.job_end_date = end || null
        if (c.job_id) await supabase.from('rsa_jobs').update({ date_start: start || null, date_end: end || null, ...(update.job_amount !== undefined ? { revenue: update.job_amount || 0 } : {}) }).eq('id', c.job_id)
        if (body.job_date !== undefined) await log(id, 'job_updated', { new_value: start || 'no date' })
        else await log(id, 'job_end_moved', { new_value: end || 'no date' })
        break
      }

      // ---------- Job done ----------
      case 'complete': {
        update = { status: 'completed', completed_at: new Date().toISOString(), next_follow_up: null }
        // Thumbtack customers get asked for the review in Thumbtack (it ranks pros by it).
        if (c.source === 'thumbtack' && !(c.tags || []).includes('thumbtack_review')) update.tags = [...(c.tags || []), 'thumbtack_review']
        if (c.job_id) await supabase.from('rsa_jobs').update({ status: 'completed', date_end: todayET() }).eq('id', c.job_id)
        let prospectId = null
        try { prospectId = await ensureProspect(c.email === 'noemail@placeholder.com' ? { ...c, email: null } : c, { customer: true }) } catch {}
        await log(id, 'status_change', { old_value: c.status, new_value: 'completed' })
        result.prospect_id = prospectId
        break
      }

      case 'thumbtack_review_asked': {
        update = { tags: withoutTags(c.tags, ['thumbtack_review']), last_contacted_at: new Date().toISOString() }
        await log(id, 'thumbtack_review_asked', { note: 'Asked for a Thumbtack review in the Thumbtack chat' })
        break
      }

      case 'lost': {
        const reason = clean(body.reason, 120) || 'Other'
        update = { status: 'lost', close_reason: reason, lost_at: new Date().toISOString(), next_follow_up: null }
        await log(id, 'status_change', { old_value: c.status, new_value: 'lost', note: 'Reason: ' + reason })
        break
      }

      case 'reopen': {
        update = { status: 'estimate', lost_at: null, completed_at: null, next_follow_up: todayET(), tags: withoutTags(c.tags, ['gone_cold']) }
        await log(id, 'status_change', { old_value: c.status, new_value: 'estimate', note: 'Reopened' })
        break
      }

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    }
    if (CLEARS_CALL.includes(action)) update.call_pending_at = null

    const { data, error } = await supabase.from('contact_submissions').update(update).eq('id', id).select(SELECT).single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, data, ...result })
  } catch (e) {
    console.error('Estimates API error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
