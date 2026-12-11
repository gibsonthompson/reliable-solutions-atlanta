import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { sendFromReceptionist, voiceAiClientGet, STOP_BATCH_TYPES } from '../../../../lib/voiceai-sms'
import { nextFollowUpAfter, COLD_AFTER, normalizeStage } from '../../../../lib/pipeline'
import { nextMorning, queueReminder, reviewSettings } from '../../../../lib/text-queue'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Sends scheduled texts that are due (see lib/text-queue.js).
// A database job (pg_cron, "rsa-text-queue") calls this every 2 minutes while
// something is due, with a token only the database and this server can read
// (rsa_private_settings). A few texts per wake-up at most; the schedule already
// spaces them minutes apart.

const PER_RUN = 3

async function tokenOk(request) {
  const given = request.headers.get('x-queue-token') || ''
  if (given.length < 32) return false
  const { data } = await supabase.from('rsa_private_settings').select('value').eq('key', 'text_queue_token').maybeSingle()
  return !!data?.value && data.value === given
}

const later = (min) => new Date(Date.now() + min * 60000).toISOString()

async function log(contact_id, action, { new_value = null, note = null } = {}) {
  if (!contact_id) return
  await supabase.from('rsa_activity_log').insert([{ contact_id, action, new_value, note }])
}

// Is this text still the right thing to send?
async function stillWanted(row, c) {
  if (row.kind === 'review_reminder') return reminderStillWanted(row, c)
  if (!c) return 'Contact was deleted'
  const stage = normalizeStage(c.status)
  if (row.kind === 'follow_up') {
    if (stage !== 'estimate') return 'No longer an open estimate'
    if (c.last_contacted_at && new Date(c.last_contacted_at) > new Date(row.created_at)) return 'Someone already reached out after this was scheduled'
  } else {
    if (stage !== 'completed') return 'Job is no longer marked completed'
    const { data: prior } = await supabase.from('rsa_review_requests').select('id').eq('phone_snapshot', row.phone).eq('status', 'sent').limit(1)
    if (prior?.length) return 'Already got a review text'
  }
  return null
}

// A reminder only goes to someone who has not opened the link, has not texted
// back, and is not marked as reviewed.
async function reminderStillWanted(row, c) {
  if (row.contact_id && !c) return 'Contact was deleted'
  if (c && normalizeStage(c.status) !== 'completed') return 'Job is no longer marked completed'
  const { data: req } = row.review_request_id
    ? await supabase.from('rsa_review_requests').select('id, created_at, opened_at, reviewed_at, reminder_sent_at').eq('id', row.review_request_id).maybeSingle()
    : { data: null }
  if (!req) return 'The review text it follows was removed'
  if (req.reviewed_at) return 'Marked as reviewed'
  if (req.opened_at) return 'They opened the review link'
  if (req.reminder_sent_at) return 'Reminder already sent'
  const { data: newer } = await supabase.from('rsa_review_requests').select('id').eq('phone_snapshot', row.phone).eq('status', 'sent').gt('created_at', req.created_at).limit(1)
  if (newer?.length) return 'A newer review text went out'
  const r = await voiceAiClientGet('/messages', { phone: row.phone, limit: 25 })
  if (r.ok) {
    const replied = (r.data?.data || []).some(m => m.direction === 'inbound' && new Date(m.created_at) > new Date(req.created_at))
    if (replied) return 'They texted back'
  }
  return null
}

async function afterSent(row, c, messageId) {
  const now = new Date().toISOString()
  if (row.kind === 'follow_up') {
    const count = (c.followup_count || 0) + 1
    let tags = (c.tags || []).filter(t => t !== 'needs_follow_up')
    if (count >= COLD_AFTER && !tags.includes('gone_cold')) tags = [...tags, 'gone_cold']
    await supabase.from('contact_submissions').update({
      followup_count: count, last_follow_up_at: now, last_contacted_at: now, next_follow_up: nextFollowUpAfter(count), tags,
    }).eq('id', c.id)
    await log(c.id, 'follow_up', { new_value: 'text', note: row.body })
  } else if (row.kind === 'review_reminder') {
    await supabase.from('rsa_review_requests').update({ reminder_sent_at: now }).eq('id', row.review_request_id)
    if (row.prospect_id) {
      await supabase.from('rsa_outreach_log').insert([{ prospect_id: row.prospect_id, type: 'sms', subject: 'Google Review Reminder', body: row.body, user_id: row.created_by }])
    }
    if (c) await log(c.id, 'review_reminder_sent', { note: row.body })
  } else {
    const { data: req } = await supabase.from('rsa_review_requests').insert([{
      prospect_id: row.prospect_id, contact_id: row.contact_id || null, name_snapshot: row.name, phone_snapshot: row.phone, body: row.body,
      status: 'sent', telnyx_message_id: messageId || null, sent_by: row.created_by, created_at: now, link_code: row.link_code || null,
    }]).select('id').single()
    if (req?.id && row.link_code) {
      try {
        await queueReminder(supabase, {
          settings: await reviewSettings(supabase), requestId: req.id, code: row.link_code, name: c?.name || row.name,
          email: c?.email, phone: row.phone, contactId: row.contact_id, prospectId: row.prospect_id, createdBy: row.created_by,
        })
      } catch (e) { console.error('queue reminder', e) }
    }
    if (row.prospect_id) {
      await supabase.from('rsa_outreach_log').insert([{ prospect_id: row.prospect_id, type: 'sms', subject: 'Google Review Request', body: row.body, user_id: row.created_by }])
      const { data: p } = await supabase.from('rsa_prospects').select('outreach_count').eq('id', row.prospect_id).maybeSingle()
      await supabase.from('rsa_prospects').update({ outreach_count: (p?.outreach_count || 0) + 1, last_contacted_at: now }).eq('id', row.prospect_id)
    }
    await supabase.from('contact_submissions').update({ last_contacted_at: now, tags: (c.tags || []).filter(t => t !== 'needs_review') }).eq('id', c.id)
    await log(c.id, 'review_request_sent', { note: row.body })
  }
}

async function run() {
  // A run that died mid-send: try again. The idempotency key means the
  // receptionist returns the first send instead of texting twice.
  await supabase.from('rsa_text_queue').update({ status: 'scheduled' })
    .eq('status', 'sending').lt('send_at', new Date(Date.now() - 10 * 60000).toISOString()).lt('attempts', 3)
  await supabase.from('rsa_text_queue').update({ status: 'failed', error: 'Gave up after 3 tries' })
    .eq('status', 'sending').lt('send_at', new Date(Date.now() - 10 * 60000).toISOString()).gte('attempts', 3)

  const { data: due } = await supabase.from('rsa_text_queue').select('*')
    .eq('status', 'scheduled').lte('send_at', new Date().toISOString())
    .order('send_at', { ascending: true }).limit(PER_RUN)

  const results = []
  for (const row of due || []) {
    // Claim it so two runs never send the same text.
    const { data: claimed } = await supabase.from('rsa_text_queue')
      .update({ status: 'sending', attempts: (row.attempts || 0) + 1 })
      .eq('id', row.id).eq('status', 'scheduled').select('id')
    if (!claimed?.length) continue

    const { data: c } = row.contact_id ? await supabase.from('contact_submissions').select('*').eq('id', row.contact_id).maybeSingle() : { data: null }
    const skip = await stillWanted(row, c)
    if (skip) {
      await supabase.from('rsa_text_queue').update({ status: 'skipped', error: skip }).eq('id', row.id)
      results.push({ id: row.id, status: 'skipped', reason: skip })
      continue
    }

    const r = await sendFromReceptionist({
      to: row.phone, body: row.body, label: row.kind === 'follow_up' ? 'Follow-Ups' : 'Reviews', idempotencyKey: `rsa-queue-${row.id}`,
    })

    if (r.ok) {
      await supabase.from('rsa_text_queue').update({ status: 'sent', sent_at: new Date().toISOString(), error: null }).eq('id', row.id)
      try { await afterSent(row, c, r.id) } catch (e) { console.error('text-queue afterSent', e) }
      results.push({ id: row.id, status: 'sent' })
      continue
    }

    // Timing problems: put it back in line instead of failing it.
    if (r.type === 'outside_sending_hours' || r.type === 'daily_limit_reached') {
      const when = r.nextAllowedAt ? new Date(new Date(r.nextAllowedAt).getTime() + (5 + Math.random() * 40) * 60000) : nextMorning()
      await supabase.from('rsa_text_queue').update({ status: 'scheduled', send_at: when.toISOString(), attempts: row.attempts || 0 }).eq('id', row.id)
      results.push({ id: row.id, status: 'moved', to: when.toISOString() })
      break
    }
    if (r.type === 'sending_too_fast' || r.type === 'network' || r.type === 'rate_limit_exceeded') {
      await supabase.from('rsa_text_queue').update({ status: 'scheduled', send_at: later(3) }).eq('id', row.id)
      results.push({ id: row.id, status: 'retry' })
      break
    }
    await supabase.from('rsa_text_queue').update({ status: 'failed', error: r.error || r.type }).eq('id', row.id)
    results.push({ id: row.id, status: 'failed', reason: r.error })
    // Setup problems (key, plan, number) hit every text the same way, so the
    // rest of this list stops too and shows the same reason.
    if (STOP_BATCH_TYPES.has(r.type)) {
      await supabase.from('rsa_text_queue').update({ status: 'failed', error: r.error || r.type }).eq('batch_id', row.batch_id).eq('status', 'scheduled')
      break
    }
  }
  return results
}

export async function POST(request) {
  if (!(await tokenOk(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const results = await run()
    return NextResponse.json({ ok: true, results })
  } catch (e) {
    console.error('cron text-queue', e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
