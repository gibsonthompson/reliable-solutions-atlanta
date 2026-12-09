import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
import { todayET, addDaysET, nextFollowUpAfter, COLD_AFTER, SERVICE_OPTIONS } from '../../../../lib/pipeline'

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
        status: 'estimate',
        source: 'admin',
        scheduled_date: validDate(body.scheduled_date),
        scheduled_time: clean(body.scheduled_time, 40),
        quoted_amount: money(body.quoted_amount),
        next_follow_up: validDate(body.next_follow_up) || todayET(),
        tags: Array.isArray(body.tags) ? body.tags.filter(t => typeof t === 'string').slice(0, 5) : [],
        assigned_to: body.assigned_to || null,
      }
      const { data, error } = await supabase.from('contact_submissions').insert([row]).select(SELECT).single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      await log(data.id, 'created', { new_value: 'estimate', note: `Added by ${auth.user.name || 'team'}` })
      try { await ensureProspect({ ...data, phone: row.phone === '0000000000' ? null : row.phone, email: row.email === 'noemail@placeholder.com' ? null : row.email }) } catch {}
      return NextResponse.json({ success: true, data })
    }

    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
    const { data: c, error: getErr } = await supabase.from('contact_submissions').select('*').eq('id', id).single()
    if (getErr || !c) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    let update = {}
    let result = {}

    switch (action) {
      // ---------- Follow-up logged ----------
      case 'follow_up': {
        const method = ['text', 'call_no_answer', 'voicemail', 'talked', 'email', 'in_person'].includes(body.method) ? body.method : 'text'
        const count = (c.followup_count || 0) + 1
        let tags = withoutTags(c.tags, ['needs_follow_up'])
        if (method === 'talked') tags = withoutTags(tags, ['gone_cold'])
        else if (count >= COLD_AFTER && !tags.includes('gone_cold')) tags = [...tags, 'gone_cold']
        const next = validDate(body.next_follow_up) || (method === 'talked' ? addDaysET(2) : nextFollowUpAfter(count))
        update = { followup_count: count, last_follow_up_at: new Date().toISOString(), last_contacted_at: new Date().toISOString(), next_follow_up: next, tags }
        await log(id, 'follow_up', { new_value: method, note: clean(body.note, 1000) })
        result.next_follow_up = next
        break
      }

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
        const amount = money(body.job_amount) ?? (Number(c.quoted_amount) || null)
        update = {
          status: 'job', job_date: jobDate, job_time: clean(body.job_time, 40), job_amount: amount,
          next_follow_up: null, tags: withoutTags(c.tags, ['needs_follow_up', 'gone_cold']),
        }
        // Put it on the crew schedule.
        let jobId = c.job_id
        if (!jobId) {
          const { data: job } = await supabase.from('rsa_jobs').insert([{
            address: c.address || c.name, client: c.name, notes: c.service_type || null, description: c.service_type || null,
            date_start: jobDate, date_end: validDate(body.job_end_date), status: 'active',
            labor: 0, material: 0, gas: 0, misc: 0, revenue: amount || 0, taxes: 0, payment_method: null,
          }]).select('id').single()
          jobId = job?.id || null
        } else {
          await supabase.from('rsa_jobs').update({ date_start: jobDate, revenue: amount || 0, status: 'active' }).eq('id', jobId)
        }
        if (jobId) {
          update.job_id = jobId
          for (const m of (Array.isArray(body.crew) ? body.crew : []).slice(0, 12)) {
            if (m?.user_id) await supabase.from('rsa_job_crew').upsert({ job_id: jobId, user_id: m.user_id, role: m.role || 'crew', assigned_by: auth.user.id }, { onConflict: 'job_id,user_id' })
          }
        }
        await log(id, 'status_change', { old_value: c.status, new_value: 'job', note: [jobDate ? `Job date ${jobDate}` : 'No date yet', amount ? `$${amount.toLocaleString('en-US')}` : null].filter(Boolean).join(', ') })
        result.job_id = jobId
        break
      }

      case 'update_job': {
        const jobDate = body.job_date === null ? null : validDate(body.job_date)
        update = { job_date: jobDate, job_time: clean(body.job_time, 40) }
        if (body.job_amount !== undefined) update.job_amount = money(body.job_amount)
        if (c.job_id) await supabase.from('rsa_jobs').update({ date_start: jobDate, ...(update.job_amount !== undefined ? { revenue: update.job_amount || 0 } : {}) }).eq('id', c.job_id)
        await log(id, 'job_updated', { new_value: jobDate || 'no date' })
        break
      }

      // ---------- Job done ----------
      case 'complete': {
        update = { status: 'completed', completed_at: new Date().toISOString(), next_follow_up: null }
        if (c.job_id) await supabase.from('rsa_jobs').update({ status: 'completed', date_end: c.job_date ? undefined : todayET() }).eq('id', c.job_id)
        let prospectId = null
        try { prospectId = await ensureProspect(c.email === 'noemail@placeholder.com' ? { ...c, email: null } : c, { customer: true }) } catch {}
        await log(id, 'status_change', { old_value: c.status, new_value: 'completed' })
        result.prospect_id = prospectId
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

    const { data, error } = await supabase.from('contact_submissions').update(update).eq('id', id).select(SELECT).single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, data, ...result })
  } catch (e) {
    console.error('Estimates API error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
