import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../../lib/admin-auth'
import { formatPhoneForSms, personalizeMessage } from '../../../../../lib/reviews'

export const maxDuration = 60

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Same messaging profile as the notify and broadcast routes.
const TELNYX_MSG_PROFILE = '40019bc3-6345-42ca-84bd-a9a2ed3bd66f'

// The page sends contacts in small batches so each request stays well under the time limit.
const MAX_PER_REQUEST = 25

async function sendSms(to, text) {
  if (!process.env.TELNYX_API_KEY) return { success: false, error: 'Texting is not set up (no Telnyx key)' }
  try {
    const res = await fetch('https://api.telnyx.com/v2/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.TELNYX_API_KEY}` },
      body: JSON.stringify({ from: process.env.RSA_TELNYX_FROM, to, text, messaging_profile_id: TELNYX_MSG_PROFILE }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) return { success: true, message_id: data?.data?.id || null }
    const err = data?.errors?.[0]?.detail || data?.errors?.[0]?.title || `HTTP ${res.status}`
    console.error('[REVIEW SMS]', to, err)
    return { success: false, error: err }
  } catch (e) {
    console.error('[REVIEW SMS] threw:', e)
    return { success: false, error: e.message || 'Network error' }
  }
}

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
      .select('id, name, phone, outreach_count')
      .in('id', prospect_ids)
    if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 })

    const byId = new Map((prospects || []).map(p => [p.id, p]))

    // Phones that already got a review text. Duplicate contact records share a
    // phone, so checking by phone keeps a person from getting the link twice.
    const phones = (prospects || []).map(p => formatPhoneForSms(p.phone)).filter(Boolean)
    const alreadySent = new Set()
    if (!allow_resend && phones.length) {
      const { data: prior } = await supabase
        .from('rsa_review_requests')
        .select('phone_snapshot')
        .eq('status', 'sent')
        .in('phone_snapshot', phones)
      for (const r of prior || []) alreadySent.add(r.phone_snapshot)
    }

    const results = []
    const sentThisBatch = new Set()

    for (const id of prospect_ids) {
      const p = byId.get(id)
      if (!p) { results.push({ prospect_id: id, status: 'skipped', reason: 'Contact not found' }); continue }

      const to = formatPhoneForSms(p.phone)
      if (!to) { results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: 'No valid phone number' }); continue }
      if (alreadySent.has(to) || sentThisBatch.has(to)) { results.push({ prospect_id: id, name: p.name, status: 'skipped', reason: 'Already sent a review text' }); continue }

      const body = personalizeMessage(template, { name: p.name, link })
      const sms = await sendSms(to, body)
      const now = new Date().toISOString()

      await supabase.from('rsa_review_requests').insert([{
        prospect_id: p.id,
        name_snapshot: p.name || null,
        phone_snapshot: to,
        body,
        status: sms.success ? 'sent' : 'failed',
        telnyx_message_id: sms.message_id || null,
        error_message: sms.success ? null : sms.error,
        sent_by: auth.user.id,
        created_at: now,
      }])

      if (sms.success) {
        sentThisBatch.add(to)
        // Show it on the contact's Outreach History and bump their counters.
        await supabase.from('rsa_outreach_log').insert([{ prospect_id: p.id, type: 'sms', subject: 'Google Review Request', body, user_id: auth.user.id }])
        await supabase.from('rsa_prospects').update({ outreach_count: (p.outreach_count || 0) + 1, last_contacted_at: now }).eq('id', p.id)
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
    return NextResponse.json({ success: true, summary, results })
  } catch (e) {
    console.error('Review send error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
