import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Website form submissions the spam filter held back.
// Admin only: these rows contain whatever people typed into the form.
async function requireAdmin(request) {
  const auth = await verifyAdmin(request)
  if (auth.error) return auth.error
  if (!auth.authenticated || !auth.isAdmin) {
    return NextResponse.json({ error: 'Admins only' }, { status: 403 })
  }
  return null
}

// GET: blocked submissions from the last 90 days, newest first.
// ?count_only=1 returns just the number not yet reviewed in the last 30 days.
export async function GET(request) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)

    if (searchParams.get('count_only') === '1') {
      const since = new Date(Date.now() - 30 * 864e5).toISOString()
      const { count, error } = await supabase
        .from('rsa_blocked_submissions')
        .select('id', { count: 'exact', head: true })
        .is('restored_at', null)
        .gte('created_at', since)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ count: count || 0 })
    }

    const since = new Date(Date.now() - 90 * 864e5).toISOString()
    const { data, error } = await supabase
      .from('rsa_blocked_submissions')
      .select('*')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ data: data || [] })
  } catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST { id }: move a blocked submission back into Requests as a new lead.
export async function POST(request) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await request.json()
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
    const adminId = request.headers.get('x-admin-user-id')

    const { data: blocked, error: loadError } = await supabase
      .from('rsa_blocked_submissions')
      .select('*')
      .eq('id', id)
      .single()
    if (loadError || !blocked) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (blocked.restored_contact_id) {
      return NextResponse.json({ success: true, data: { id: blocked.restored_contact_id }, already: true })
    }
    if (!blocked.name || !blocked.phone) {
      return NextResponse.json({ error: 'This submission has no name or phone, so it cannot become a request' }, { status: 400 })
    }

    const insertData = {
      name: blocked.name,
      email: blocked.email || null,
      phone: blocked.phone,
      service_type: blocked.service_type || 'Other',
      message: blocked.message || null,
      address: blocked.address || null,
      referral_source: blocked.referral_source || null,
      // Marks it as reviewed by a person, so the notify route texts the team without re-filtering.
      source: 'website_restored',
      status: 'new',
      // Keep the original submit time so it sorts where it belongs.
      created_at: blocked.created_at,
    }
    const { data: contact, error: insertError } = await supabase
      .from('contact_submissions')
      .insert([insertData])
      .select()
      .single()
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 })

    // Same auto-contact behavior as a normal website submission.
    try {
      const email = blocked.email ? blocked.email.toLowerCase().trim() : null
      let isDuplicate = false
      if (email) {
        const { data: existing } = await supabase
          .from('rsa_prospects').select('id').eq('email', email).limit(1).maybeSingle()
        if (existing) isDuplicate = true
      }
      if (!isDuplicate) {
        await supabase.from('rsa_prospects').insert([{
          name: blocked.name,
          email: blocked.email || null,
          phone: blocked.phone,
          source: 'website',
          status: 'new',
          notes: (blocked.service_type || 'Other') + (blocked.address ? ' - ' + blocked.address : '') + (blocked.message ? ' - ' + blocked.message : ''),
          area: blocked.service_type || 'Other',
          address: blocked.address || null,
        }])
      }
    } catch (e) {
      console.error('[BLOCKED RESTORE] auto-contact failed:', e)
    }

    await supabase
      .from('rsa_blocked_submissions')
      .update({ restored_at: new Date().toISOString(), restored_contact_id: contact.id, restored_by: adminId || null })
      .eq('id', id)

    return NextResponse.json({ success: true, data: contact })
  } catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE { id }: remove a blocked submission for good.
export async function DELETE(request) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await request.json()
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
    const { error } = await supabase.from('rsa_blocked_submissions').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
