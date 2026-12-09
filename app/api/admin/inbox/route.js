import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
import { voiceAiClientGet, voiceAiTextingReady } from '../../../../lib/voiceai-sms'
import { phoneKey } from '../../../../lib/reviews'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

function canMessage(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.messaging === true
}

// GET: every customer text conversation on RSA's receptionist number (from
// VoiceAI Connect), with names from RSA's own contacts, plus the contact list
// for starting a new text.
export async function GET(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })
    if (!voiceAiTextingReady()) return NextResponse.json({ error: 'Texting is not connected yet. Add VOICEAI_API_KEY and VOICEAI_RSA_CLIENT_ID in Vercel.', not_configured: true }, { status: 503 })

    // Up to 300 most recent conversations (3 pages).
    const conversations = []
    let cursor = null
    for (let page = 0; page < 3; page++) {
      const r = await voiceAiClientGet('/conversations', { limit: 100, cursor })
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 })
      conversations.push(...(r.data.data || []))
      if (!r.data.has_more || !r.data.next_cursor) break
      cursor = r.data.next_cursor
    }

    const { data: prospects } = await supabase
      .from('rsa_prospects')
      .select('id, name, phone, email, source')
      .order('created_at', { ascending: false })
      .limit(5000)

    const byPhone = new Map()
    for (const p of prospects || []) {
      const k = phoneKey(p.phone)
      if (k && !byPhone.has(k)) byPhone.set(k, p)
    }

    const enriched = conversations.map(c => {
      const p = byPhone.get(phoneKey(c.phone))
      return { ...c, name: (p && p.name) || c.name || null, prospect_id: p ? p.id : null }
    })

    // Contacts with a usable number, one per number, for the "New Text" picker.
    const contacts = [...byPhone.values()].map(p => ({ id: p.id, name: p.name, phone: p.phone, source: p.source }))

    return NextResponse.json({ conversations: enriched, contacts })
  } catch (e) {
    console.error('Inbox GET error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
