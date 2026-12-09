import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

function allowed(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.dashboard === true
}

// GET /api/admin/analytics?from=ISO&to=ISO
// Every number on the Site Analytics page comes from one database function
// (rsa_site_analytics), plus the website leads in the same range with their source.
export async function GET(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!allowed(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const url = new URL(request.url)
    const to = new Date(url.searchParams.get('to') || Date.now())
    const from = new Date(url.searchParams.get('from') || Date.now() - 30 * 864e5)
    if (isNaN(to) || isNaN(from) || from >= to) return NextResponse.json({ error: 'Bad date range' }, { status: 400 })
    if (to - from > 400 * 864e5) return NextResponse.json({ error: 'Pick a range under 400 days' }, { status: 400 })

    const [stats, leads, first] = await Promise.all([
      supabase.rpc('rsa_site_analytics', { p_from: from.toISOString(), p_to: to.toISOString() }),
      supabase.from('contact_submissions')
        .select('id, name, service_type, source, status, attribution, created_at')
        .gte('created_at', from.toISOString()).lt('created_at', to.toISOString())
        .not('attribution', 'is', null)
        .order('created_at', { ascending: false }).limit(200),
      supabase.from('rsa_site_events').select('created_at').order('created_at', { ascending: true }).limit(1),
    ])
    if (stats.error) return NextResponse.json({ error: stats.error.message }, { status: 500 })

    return NextResponse.json({
      ...stats.data,
      leads_list: leads.data || [],
      tracking_since: first.data?.[0]?.created_at || null,
      range: { from: from.toISOString(), to: to.toISOString() },
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
