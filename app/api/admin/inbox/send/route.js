import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../../lib/admin-auth'
import { sendFromReceptionist } from '../../../../../lib/voiceai-sms'

function canMessage(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.messaging === true
}

// POST { to, body, client_key } -> one text from RSA's receptionist number.
// A person typing a reply is a conversation, so it can go out any time of day
// (send_window "any"). client_key keeps a double-click from texting twice.
export async function POST(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const { to, body, client_key } = await request.json()
    const text = String(body || '').trim()
    if (!to || !text) return NextResponse.json({ error: 'to and body are required' }, { status: 400 })

    const firstName = String(auth.user.name || '').trim().split(/\s+/)[0]
    const r = await sendFromReceptionist({
      to,
      body: text,
      label: firstName ? `${firstName} (RSA)` : 'RSA Team',
      idempotencyKey: client_key ? `rsa-inbox-${String(client_key).slice(0, 80)}` : undefined,
      sendWindow: 'any',
    })
    if (!r.ok) return NextResponse.json({ error: r.error, type: r.type }, { status: r.type === 'opted_out' ? 409 : 502 })
    return NextResponse.json({ success: true, id: r.id, status: r.status })
  } catch (e) {
    console.error('Inbox send error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
