import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
import { buildBatch, planSendTimes, prospectFor, formatET } from '../../../../lib/text-queue'
import { voiceAiTextingReady } from '../../../../lib/voiceai-sms'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Scheduled texts (a whole list of follow-ups or review requests, spread out).
//   GET                                   what is scheduled now, plus today's sent ones
//   POST { action: 'preview', kind, ids } every person's text, or why they are left out
//   POST { action: 'schedule', kind, ids } puts them in line, returns the times
//   POST { action: 'cancel', batch_id? }  stops texts that have not gone out yet

const KINDS = ['follow_up', 'review']
const MAX_LIST = 100

function canMessage(auth) {
  if (!auth?.user) return false
  return auth.user.role === 'admin' || auth.user.permissions?.messaging === true
}

export async function GET(request) {
  const auth = await verifyAdmin(request)
  if (auth.error) return auth.error
  if (!auth.user) return NextResponse.json({ error: 'Please sign in again' }, { status: 401 })
  const since = new Date(Date.now() - 18 * 3600 * 1000).toISOString()
  const { data, error } = await supabase
    .from('rsa_text_queue')
    .select('id, batch_id, kind, contact_id, name, body, send_at, status, error, sent_at')
    .neq('kind', 'review_reminder') // reminders wait days; they live on the Reviews page
    .or(`status.in.(scheduled,sending),send_at.gte."${since}"`)
    .order('send_at', { ascending: true })
    .limit(300)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ queue: data || [] })
}

export async function POST(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'You do not have access to texting' }, { status: 403 })
    const body = await request.json().catch(() => ({}))
    const { action } = body

    if (action === 'cancel') {
      let q = supabase.from('rsa_text_queue').update({ status: 'cancelled', error: `Stopped by ${auth.user.name || 'team'}` }).eq('status', 'scheduled')
      if (body.batch_id) q = q.eq('batch_id', body.batch_id)
      if (body.id) q = q.eq('id', body.id)
      if (!body.id && body.kind !== 'review_reminder') q = q.neq('kind', 'review_reminder')
      if (body.kind === 'review_reminder') q = q.eq('kind', 'review_reminder')
      const { data, error } = await q.select('id')
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true, cancelled: (data || []).length })
    }

    const kind = KINDS.includes(body.kind) ? body.kind : null
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter(x => typeof x === 'string'))].slice(0, MAX_LIST) : []
    if (!kind) return NextResponse.json({ error: 'Pick follow-ups or review requests' }, { status: 400 })
    if (!ids.length) return NextResponse.json({ error: 'Nobody in the list' }, { status: 400 })

    const { items, skipped } = await buildBatch(supabase, kind, ids)
    const { data: busyRows } = await supabase.from('rsa_text_queue').select('send_at').eq('status', 'scheduled')
    const times = planSendTimes(items.length, (busyRows || []).map(r => r.send_at))

    if (action === 'preview') {
      return NextResponse.json({
        success: true,
        texting_ready: voiceAiTextingReady(),
        items: items.map((it, i) => ({ ...it, send_at: times[i]?.toISOString() || null })),
        skipped,
        first: times[0] ? formatET(times[0]) : null,
        last: times.length ? formatET(times[times.length - 1]) : null,
      })
    }

    if (action !== 'schedule') return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    if (!voiceAiTextingReady()) return NextResponse.json({ error: 'Texting is not connected yet (VoiceAI Connect key or client id missing in Vercel).' }, { status: 503 })
    if (!items.length) return NextResponse.json({ error: 'Nobody in this list can get a text' }, { status: 400 })

    const batchId = crypto.randomUUID()
    const rows = []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      let prospectId = null
      if (kind === 'review') {
        const { data: c } = await supabase.from('contact_submissions').select('*').eq('id', it.contact_id).single()
        try { prospectId = await prospectFor(supabase, c) } catch {}
      }
      rows.push({
        batch_id: batchId, kind, contact_id: it.contact_id, prospect_id: prospectId,
        name: it.name, phone: it.phone, body: it.body, send_at: times[i].toISOString(),
        status: 'scheduled', created_by: auth.user.id, link_code: it.link_code || null,
      })
    }
    const { error } = await supabase.from('rsa_text_queue').insert(rows)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({
      success: true,
      batch_id: batchId,
      scheduled: rows.length,
      skipped: skipped.length,
      first: formatET(times[0]),
      last: formatET(times[times.length - 1]),
    })
  } catch (e) {
    console.error('text-queue error:', e)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
