import { createClient } from '@supabase/supabase-js'
import { NextResponse, after } from 'next/server'
import { createHash, timingSafeEqual } from 'crypto'
import { SERVICE_OPTIONS, todayET } from '../../../../lib/pipeline'

export const dynamic = 'force-dynamic'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Thumbtack sends new leads, customer messages and reviews here the moment
// they happen (Thumbtack Pro > Webhooks, "Custom Header" auth).
//
//   Lead    -> a new contact in New Leads, source "thumbtack", team gets the new lead text
//   Message -> added to that contact's history
//   Review  -> added to history, and the Needs Review tag comes off
//
// Thumbtack does not sign requests, so the webhook sends a header (x-rsa-key)
// that only Thumbtack knows. The database keeps only its SHA-256 hash
// (rsa_private_settings: thumbtack_webhook_key_hash), never the key itself.
// Every request is saved raw in rsa_webhook_events so nothing is lost if the
// payload shape changes. Always answers 200 fast: Thumbtack only waits 5 seconds
// and does not retry 4XX.

const PROVIDER = 'thumbtack'
const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex')
const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^1(\d{10})$/, '$1')
const clean = (s, max = 4000) => (s == null ? null : String(s).trim().slice(0, max) || null)

async function authorized(request) {
  const given = request.headers.get('x-rsa-key') || ''
  if (given.length < 20) return false
  const { data } = await supabase.from('rsa_private_settings').select('value').eq('key', 'thumbtack_webhook_key_hash').maybeSingle()
  if (!data?.value) return false
  const a = Buffer.from(sha256(given)), b = Buffer.from(String(data.value))
  return a.length === b.length && timingSafeEqual(a, b)
}

// The lead object can come bare or wrapped ({ data: {...} }, { event, data }).
function findObject(body, test) {
  const seen = new Set()
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 4 || seen.has(o)) return null
    seen.add(o)
    if (!Array.isArray(o) && test(o)) return o
    for (const v of Array.isArray(o) ? o : Object.values(o)) { const hit = walk(v, depth + 1); if (hit) return hit }
    return null
  }
  return walk(body, 0)
}

function eventKind(body) {
  const label = String(body?.event || body?.eventType || body?.type || body?.event_type || '').toLowerCase()
  if (/review/.test(label)) return 'review'
  if (/message/.test(label)) return 'message'
  if (/negotiation|lead/.test(label)) return 'lead'
  if (findObject(body, o => 'rating' in o || 'reviewID' in o || 'reviewId' in o)) return 'review'
  if (findObject(body, o => 'messageID' in o || ('text' in o && 'negotiationID' in o && !('request' in o)))) return 'message'
  if (findObject(body, o => 'negotiationID' in o && ('customer' in o || 'request' in o))) return 'lead'
  return 'unknown'
}

// "Basement Waterproofing", "Foundation Repair"... -> the CRM's service list.
function serviceFrom(category, description) {
  const t = `${category || ''} ${description || ''}`.toLowerCase()
  const rules = [
    [/mold|mildew/, 'Mold Remediation'],
    [/crack.*inject|inject.*crack|epoxy|polyurethane/, 'Crack Injection'],
    [/crawl ?space.*(encapsul|vapor|barrier)|encapsul/, 'Crawl Space Encapsulation'],
    [/crawl ?space.*(waterproof|moisture|water)/, 'Crawl Space Waterproofing'],
    [/crawl ?space/, 'Crawl Space Repair'],
    [/foundation|structural|pier|beam|settl/, 'Foundation Repair'],
    [/basement|waterproof|sump|seal/, 'Basement Waterproofing'],
    [/drain|gutter|grading|yard water|french/, 'Drainage'],
    [/concrete|masonry|slab|driveway/, 'Concrete Repair'],
  ]
  for (const [re, svc] of rules) if (re.test(t) && SERVICE_OPTIONS.includes(svc)) return svc
  return 'Other'
}

const inboxUrl = (negotiationID) => `https://www.thumbtack.com/pro-inbox/messages/${negotiationID}`

async function log(contact_id, action, note) {
  if (!contact_id) return
  await supabase.from('rsa_activity_log').insert([{ contact_id, action, note: clean(note, 1600) }])
}

async function contactFor(negotiationID) {
  if (!negotiationID) return null
  const { data } = await supabase.from('contact_submissions').select('id, tags, status').eq('source', PROVIDER).eq('external_id', String(negotiationID)).maybeSingle()
  return data
}

async function handleLead(body, origin) {
  const lead = findObject(body, o => 'negotiationID' in o && ('customer' in o || 'request' in o)) || {}
  const id = lead.negotiationID ? String(lead.negotiationID) : null
  if (!id) return { status: 'ignored', note: 'No negotiationID in lead' }

  const existing = await contactFor(id)
  if (existing) return { status: 'duplicate', contact_id: existing.id }

  const cust = lead.customer || {}
  const req = lead.request || {}
  const loc = req.location || {}
  const name = clean([cust.firstName, cust.lastName].filter(Boolean).join(' '), 120) || clean(cust.displayName, 120) || 'Thumbtack Customer'
  const phone = digits(cust.phone)
  const details = Array.isArray(req.details) ? req.details.filter(d => d?.question && d?.answer).map(d => `${d.question}: ${d.answer}`) : []
  const message = [clean(req.description, 3000), ...details].filter(Boolean).join('\n') || null
  const address = [clean(loc.address1 || loc.addressLine1, 200), clean(loc.city, 80), [clean(loc.state, 20), clean(loc.zipCode || loc.zip, 12)].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null
  const category = clean(req.category?.name, 120)

  const { data: row, error } = await supabase.from('contact_submissions').insert([{
    name,
    email: 'noemail@placeholder.com',
    phone: phone.length === 10 ? phone : '0000000000',
    service_type: serviceFrom(category, req.description),
    message,
    address,
    source: PROVIDER,
    referral_source: 'Thumbtack',
    external_id: id,
    external_url: inboxUrl(id),
    status: 'estimate',
    next_follow_up: todayET(),
    notes: category ? `Thumbtack request: ${category}` : null,
  }]).select('id').single()
  if (error) {
    // Two deliveries of the same lead at once: the unique index stops the second.
    if (/duplicate|unique/i.test(error.message)) return { status: 'duplicate' }
    throw new Error(error.message)
  }
  await log(row.id, 'created', `New Thumbtack lead${category ? ': ' + category : ''}`)

  // Same team text as a website lead, sent after Thumbtack gets its 200.
  after(() => fetch(`${origin}/api/contact/notify`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, type: 'new_lead' }),
  }).catch(() => {}))

  return { status: 'created', contact_id: row.id, external_id: id }
}

async function handleMessage(body) {
  const m = findObject(body, o => 'messageID' in o || ('text' in o && 'negotiationID' in o)) || {}
  const id = m.negotiationID ? String(m.negotiationID) : null
  const c = await contactFor(id)
  if (!c) return { status: 'unmatched', note: 'No contact for this Thumbtack lead', external_id: id }
  const who = String(m.from || m.sender || '').toLowerCase().includes('customer') ? 'Customer' : (m.from || 'Thumbtack')
  await log(c.id, 'thumbtack_message', `${who}: ${m.text || '(attachment)'}`)
  if (who === 'Customer') await supabase.from('contact_submissions').update({ updated_at: new Date().toISOString() }).eq('id', c.id)
  return { status: 'logged', contact_id: c.id, external_id: id }
}

async function handleReview(body) {
  const r = findObject(body, o => 'rating' in o || 'reviewID' in o || 'reviewId' in o) || {}
  const id = r.negotiationID ? String(r.negotiationID) : null
  const c = await contactFor(id)
  const text = `${r.rating ? r.rating + ' star ' : ''}Thumbtack review${r.text || r.reviewText ? ': ' + (r.text || r.reviewText) : ''}`
  if (!c) return { status: 'unmatched', note: text, external_id: id }
  await log(c.id, 'thumbtack_review', text)
  if ((c.tags || []).some(t => t === 'needs_review' || t === 'thumbtack_review')) await supabase.from('contact_submissions').update({ tags: c.tags.filter(t => t !== 'needs_review' && t !== 'thumbtack_review') }).eq('id', c.id)
  return { status: 'logged', contact_id: c.id, external_id: id }
}

export async function POST(request) {
  let body = null
  try { body = await request.json() } catch { body = null }

  if (!(await authorized(request))) {
    await supabase.from('rsa_webhook_events').insert([{ provider: PROVIDER, kind: 'rejected', status: 'unauthorized', payload: null }])
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const kind = eventKind(body)
  const { data: ev } = await supabase.from('rsa_webhook_events').insert([{ provider: PROVIDER, kind, payload: body }]).select('id').single()

  let result = { status: 'ignored' }
  try {
    const origin = new URL(request.url).origin
    if (kind === 'lead') result = await handleLead(body, origin)
    else if (kind === 'message') result = await handleMessage(body)
    else if (kind === 'review') result = await handleReview(body)
  } catch (e) {
    console.error('[THUMBTACK]', e)
    result = { status: 'error', note: String(e.message || e).slice(0, 500) }
  }
  if (ev?.id) await supabase.from('rsa_webhook_events').update({ status: result.status, contact_id: result.contact_id || null, external_id: result.external_id || null, note: result.note || null }).eq('id', ev.id)

  // 200 even on our own errors: the raw event is saved, and a 5XX would make
  // Thumbtack resend the same lead.
  return NextResponse.json({ ok: true, ...result })
}

// So the webhook address answers a plain visit instead of a 404.
export async function GET() {
  return NextResponse.json({ ok: true, service: 'thumbtack-webhook' })
}
