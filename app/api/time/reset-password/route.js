import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { signToken, verifyToken } from '../../../../lib/session'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

export async function POST(request) {
  try {
    const body = await request.json()

    if (body.step === 'verify') {
      const { username, phone } = body
      if (!username || !phone) return NextResponse.json({ error: 'Username and phone required' }, { status: 400 })

      const { data: user, error } = await supabase
        .from('rsa_users')
        .select('id, phone, is_active')
        .eq('username', username.toLowerCase().trim())
        .single()

      if (error || !user) return NextResponse.json({ error: 'No account found with that username' }, { status: 404 })
      if (!user.is_active) return NextResponse.json({ error: 'This account is disabled' }, { status: 401 })

      // Normalize phone numbers for comparison (strip everything except digits)
      const normalizePhone = (p) => (p || '').replace(/\D/g, '')
      const inputDigits = normalizePhone(phone)
      const storedDigits = normalizePhone(user.phone)

      if (!storedDigits) return NextResponse.json({ error: 'No phone number on file. Contact your admin to reset your password.' }, { status: 400 })
      if (inputDigits !== storedDigits) return NextResponse.json({ error: 'Phone number does not match our records' }, { status: 401 })

      // A short-lived signed ticket proves this check passed. The reset step
      // only accepts this ticket, never a bare user id.
      const reset_token = await signToken({ kind: 'reset', uid: user.id }, 10 * 60)
      return NextResponse.json({ reset_token })
    }

    if (body.step === 'reset') {
      const { reset_token, new_password } = body
      const ticket = await verifyToken(reset_token)
      if (!ticket || ticket.kind !== 'reset' || !ticket.uid) return NextResponse.json({ error: 'This reset link expired. Start again.' }, { status: 401 })
      const user_id = ticket.uid
      if (!new_password) return NextResponse.json({ error: 'New password required' }, { status: 400 })
      if (new_password.length < 4) return NextResponse.json({ error: 'Password must be at least 4 characters' }, { status: 400 })

      const password_hash = await bcrypt.hash(new_password, 10)
      const { error } = await supabase
        .from('rsa_users')
        .update({ password_hash, updated_at: new Date().toISOString() })
        .eq('id', user_id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Invalid step' }, { status: 400 })
  } catch (error) {
    console.error('Reset password error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}