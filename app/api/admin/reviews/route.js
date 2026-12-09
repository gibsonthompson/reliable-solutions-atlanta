import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
import { DEFAULT_REVIEW_LINK } from '../../../../lib/reviews'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const DEFAULT_TEMPLATE = 'Hi {first_name}, thank you for choosing Reliable Solutions Atlanta! If you have a minute, a quick Google review would mean a lot to our team: {link} Reply STOP to opt out.'

function canMessage(auth) {
  if (!auth?.user) return false
  if (auth.user.role === 'admin') return true
  return auth.user.permissions?.messaging === true
}

// GET - settings, every contact, and every review request ever sent
export async function GET(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const [settingsRes, prospectsRes, requestsRes] = await Promise.all([
      supabase.from('rsa_review_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('rsa_prospects').select('id, name, phone, email, source, is_customer, created_at').order('created_at', { ascending: false }),
      supabase.from('rsa_review_requests').select('id, prospect_id, name_snapshot, phone_snapshot, body, status, error_message, created_at').order('created_at', { ascending: false }).limit(5000),
    ])

    if (prospectsRes.error) return NextResponse.json({ error: prospectsRes.error.message }, { status: 500 })
    if (requestsRes.error) return NextResponse.json({ error: requestsRes.error.message }, { status: 500 })

    const settings = settingsRes.data || { review_link: DEFAULT_REVIEW_LINK, message_template: DEFAULT_TEMPLATE }

    return NextResponse.json({
      settings: { review_link: settings.review_link, message_template: settings.message_template, updated_at: settings.updated_at || null },
      contacts: prospectsRes.data || [],
      requests: requestsRes.data || [],
    })
  } catch (e) {
    console.error('Reviews GET error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - save the review link and message
export async function PUT(request) {
  try {
    const auth = await verifyAdmin(request)
    if (auth.error) return auth.error
    if (!canMessage(auth)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

    const { review_link, message_template } = await request.json()
    const template = (message_template || '').trim()
    // The review link is the link typed into the message, or the one sent
    // alongside it for messages that still use the {link} placeholder.
    const inMessage = (template.match(/https?:\/\/[^\s]+/i) || [])[0] || ''
    const link = (inMessage || review_link || '').trim()

    if (!template) return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    if (!/^https?:\/\/\S+$/i.test(link)) return NextResponse.json({ error: 'Paste your Google review link into the message' }, { status: 400 })

    const { data, error } = await supabase
      .from('rsa_review_settings')
      .upsert({ id: 1, review_link: link, message_template: template, updated_by: auth.user.id, updated_at: new Date().toISOString() })
      .select()
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, settings: { review_link: data.review_link, message_template: data.message_template, updated_at: data.updated_at } })
  } catch (e) {
    console.error('Reviews PUT error:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
