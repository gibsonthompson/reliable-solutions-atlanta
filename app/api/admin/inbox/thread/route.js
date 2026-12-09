import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../../lib/admin-auth'
import { voiceAiClientGet, voiceAiClientPost } from '../../../../../lib/voiceai-sms'

export const dynamic = 'force-dynamic'

function canMessage(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.messaging === true
}

// GET ?phone=&conversation_id=&mark_read=1
// The whole thread with one customer, oldest first (up to the last 300 texts).
// Opening it marks the conversation read in VoiceAI Connect too.
export async function GET(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const url = new URL(request.url)
    const phone = url.searchParams.get('phone')
    const conversationId = url.searchParams.get('conversation_id')
    if (!phone) return NextResponse.json({ error: 'phone is required' }, { status: 400 })

    const messages = []
    let cursor = null
    for (let page = 0; page < 3; page++) {
      const r = await voiceAiClientGet('/messages', { phone, limit: 100, cursor })
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 })
      messages.push(...(r.data.data || []))
      if (!r.data.has_more || !r.data.next_cursor) break
      cursor = r.data.next_cursor
    }
    messages.reverse()

    if (conversationId && url.searchParams.get('mark_read') === '1') {
      await voiceAiClientPost(`/conversations/${encodeURIComponent(conversationId)}/read`)
    }

    return NextResponse.json({ messages })
  } catch (e) {
    console.error('Inbox thread error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
