import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../../lib/admin-auth'
import { formatPhoneForSms, personalizeMessage, phoneKey } from '../../../../../lib/reviews'
import { sendFromReceptionist, voiceAiTextingReady, STOP_BATCH_TYPES } from '../../../../../lib/voiceai-sms'
import { newLinkCode, trackedUrl, swapReviewLink } from '../../../../../lib/review-tracking'
import { queueReminder, reviewSettings } from '../../../../../lib/text-queue'

export const maxDuration = 60

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Texts go out FROM RSA's AI receptionist number through VoiceAI Connect
// (lib/voiceai-sms.js), so replies land in the receptionist's Messages inbox.
// That API spaces sends out (about 1.5s apart), so batches stay small to finish
// well inside the time limit.
const MAX_PER_REQUEST = 10

function canMessage(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.messaging === true
}

// POST { prospect_ids: [...], message_template, review_link, allow_resend? }
// Sends one personalized text per contact and records every attempt.
export async function POST(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const { prospect_ids, message_template, review_link, allow_resend } = await request.json()

    if (!voiceAiTextingReady()) {
      return NextResponse.json({ error: 'Texting is not connected yet. Add VOICEAI_API_KEY and VOICEAI_RSA_CLIENT_ID in Vercel, then redeploy.' }, { status: 503 })
    }

    if (!Array.isArray(prospect_ids) || prospect_ids.length === 0) return NextResponse.json({ error: 'No contacts selected' }, { status: 400 })
    if (prospect_ids.length > MAX_PER_REQUEST) return NextResponse.json({ error: `Send at most ${MAX_PER_REQUEST} per request` }, { status: 400 })

    const template = (message_template || '').trim()
    const inMessage = (template.match(/https?:\/\/[^\s]+/i) || [])[0] || ''
    const link = (inMessage || review_link || '').trim()
    if (!template) return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    if (!inMessage && !/\{link\}/i.test(template)) return NextResponse.json({ error: 'Paste your Google review link into the message' }, { status: 400 })
    if (!/^https?:\/\/\S+$/i.test(link)) return NextResponse.json({ error: 'Paste your Google review link into the message' }, { status: 400 })

    const { data: prospects, error: pErr } = await supabase
      .from('rsa_prospects')
      .select('id, name, email, phone, outreach_count')
      .in('id', prospect_ids)
    if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 })

    const byId = new Map((prospects || []).map(p => [p.id, p]))

    // Phones that already got a review text. Duplicate contact records share a
    // phone, so checking by phone keeps a person from getting the link twice.
    const phones = (prospects || []).map(p => formatPhoneForSms(p.phone)).filter(Boolean)
    const alreadySent = new Set()
    const attemptsByPhone = new Map() // earlier tries per phone, for a fresh idempotency key on a retry
    if (phones.length) {
      const { data: prior } = await supabase
        .from('rsa_review_requests')
        .select('phone_snapshot, status')
        .in('phone_snapshot', phones)
      for (const r of prior || []) {
        attemptsByPhone.set(r.phone_snapshot, (attemptsByPhone.get(r.phone_snapshot) || 0) + 1)
        if (r.status === 'sent' && !allow_resend) alreadySent.add(r.phone_snapshot)
      }
    }
    let stopReason = null
    const settings = await reviewSettings(supabase)

    const results = []
    const sentThisBatch = new Set()

    for (const id of prospect_ids) {
      const p = byId.get(id)
      if (!p) { results.push({ prospect_id: id, status: 'skipped', reason: 'Contact not found' }); continue }
      if (stopReason) { results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: stopReason }); continue }

      const to = formatPhoneForSms(p.phone)
      if (!to) { results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: 'No valid phone number' }); continue }
      if (alreadySent.has(to) || sentThisBatch.has(to)) { results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: 'Already sent a review text' }); continue }

      // Their own tracked link, so the Reviews page can show who opened it.
      const code = newLinkCode()
      const body = swapReviewLink(personalizeMessage(template, { name: p.name, email: p.email, link }), link, trackedUrl(code))
      // Same key on a network retry (no double text); a new key for a real resend.
      const idempotencyKey = `rsa-review-${phoneKey(to)}-${attemptsByPhone.get(to) || 0}`
      const r = await sendFromReceptionist({ to, body, label: 'Reviews', idempotencyKey })

      // Problems that hit everyone the same way stop the batch. Nothing was
      // sent to this contact, so nothing is recorded for them.
      if (!r.ok && STOP_BATCH_TYPES.has(r.type)) {
        stopReason = r.type === 'outside_sending_hours'
          ? `Texts only go out 8am to 9pm${r.nextAllowedAt ? `, next ${new Date(r.nextAllowedAt).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}`
          : r.error
        results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: stopReason })
        continue
      }
      const sms = r.ok ? { success: true, message_id: r.id } : { success: false, error: r.error }
      const now = new Date().toISOString()

      const { data: reqRow } = await supabase.from('rsa_review_requests').insert([{
        prospect_id: p.id,
        link_code: sms.success ? code : null,
        name_snapshot: p.name || null,
        phone_snapshot: to,
        body,
        status: sms.success ? 'sent' : 'failed',
        telnyx_message_id: sms.message_id || null,
        error_message: sms.success ? null : sms.error,
        sent_by: auth.user.id,
        created_at: now,
      }]).select('id').single()

      if (sms.success) {
        sentThisBatch.add(to)
        // Show it on the contact's Outreach History and bump their counters.
        await supabase.from('rsa_outreach_log').insert([{ prospect_id: p.id, type: 'sms', subject: 'Google Review Request', body, user_id: auth.user.id }])
        await supabase.from('rsa_prospects').update({ outreach_count: (p.outreach_count || 0) + 1, last_contacted_at: now }).eq('id', p.id)
        try {
          await queueReminder(supabase, { settings, requestId: reqRow?.id, code, name: p.name, email: p.email, phone: to, prospectId: p.id, createdBy: auth.user.id })
        } catch (e) { console.error('queue reminder', e) }
        results.push({ prospect_id: id, name: p.name, status: 'sent' })
      } else {
        results.push({ prospect_id: id, name: p.name, status: 'failed', reason: sms.error })
      }
    }

    const summary = {
      sent: results.filter(r => r.status === 'sent').length,
      failed: results.filter(r => r.status === 'failed').length,
      skipped: results.filter(r => r.status === 'skipped').length,
    }
    return NextResponse.json({ success: true, summary, results, stopped: stopReason })
  } catch (e) {
    console.error('Review send error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
