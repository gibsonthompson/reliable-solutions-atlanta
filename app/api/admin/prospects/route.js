import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { phoneKey } from '../../../../lib/reviews'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// GET all prospects
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    let query = supabase
      .from('rsa_prospects')
      .select('*')
      .order('created_at', { ascending: false })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,brokerage.ilike.%${search}%,area.ilike.%${search}%`)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ prospects: data })
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST create prospect or bulk import
export async function POST(request) {
  try {
    const body = await request.json()

    // Bulk import
    if (body.leads && body.columnMapping) {
      return handleBulkImport(body)
    }

    // Single create
    const { name, email, phone, brokerage, area, source, notes } = body

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('rsa_prospects')
      .insert([{ name, email, phone, brokerage, area, source: source || 'manual', notes }])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, prospect: data })
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH update prospect
export async function PATCH(request) {
  try {
    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Prospect ID required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('rsa_prospects')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, prospect: data })
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE prospect
export async function DELETE(request) {
  try {
    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: 'Prospect ID required' }, { status: 400 })
    }

    // Delete outreach logs first
    await supabase
      .from('rsa_outreach_log')
      .delete()
      .eq('prospect_id', id)

    const { error } = await supabase
      .from('rsa_prospects')
      .delete()
      .eq('id', id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Valid database columns for rsa_prospects
const VALID_COLUMNS = ['name', 'email', 'phone', 'brokerage', 'area', 'notes']

// Bulk CSV import handler
async function handleBulkImport({ leads, columnMapping, defaultSource }) {
  let imported = 0
  let duplicates = 0
  const errors = []

  console.log('[CSV Import] columnMapping received:', JSON.stringify(columnMapping))
  console.log('[CSV Import] leads count:', leads.length)
  console.log('[CSV Import] first row sample:', JSON.stringify(leads[0] || {}))

  // Get existing emails to check duplicates
  const existingEmails = new Set()
  const existingPhones = new Set()
  const { data: existing } = await supabase
    .from('rsa_prospects')
    .select('email, phone')

  if (existing) {
    existing.forEach(p => {
      if (p.email) existingEmails.add(p.email.toLowerCase().trim())
      const key = phoneKey(p.phone)
      if (key) existingPhones.add(key)
    })
  }

  const toInsert = []

  for (let i = 0; i < leads.length; i++) {
    const row = leads[i]
    try {
      // Build prospect dynamically from columnMapping
      const prospect = {
        source: defaultSource || 'csv_import',
        status: 'new',
      }

      // Map each field from columnMapping
      for (const [fieldKey, csvHeader] of Object.entries(columnMapping)) {
        if (!csvHeader || !csvHeader.trim()) continue // Skip unmapped fields

        const value = row[csvHeader] == null ? '' : String(row[csvHeader]).trim()
        if (!value) continue // Skip empty values

        // Only set recognized database columns
        if (VALID_COLUMNS.includes(fieldKey)) {
          prospect[fieldKey] = value
        }
        // Handle alternate key names
        if (fieldKey === 'contact_name' && !prospect.name) {
          prospect.name = value
        }
      }

      // Must have a name
      if (!prospect.name || !prospect.name.trim()) {
        errors.push({ row: i + 2, error: 'Missing name' })
        continue
      }

      // Check duplicate by email or phone (customer lists often have no email)
      const emailLower = prospect.email ? prospect.email.toLowerCase().trim() : ''
      const phone = phoneKey(prospect.phone)
      if ((emailLower && existingEmails.has(emailLower)) || (phone && existingPhones.has(phone))) {
        duplicates++
        continue
      }
      if (emailLower) existingEmails.add(emailLower)
      if (phone) existingPhones.add(phone)

      toInsert.push(prospect)
    } catch (err) {
      errors.push({ row: i + 2, error: 'Parse error' })
    }
  }

  console.log('[CSV Import] toInsert count:', toInsert.length)
  if (toInsert.length > 0) {
    console.log('[CSV Import] first prospect sample:', JSON.stringify(toInsert[0]))
  }

  // Batch insert (chunks of 50)
  for (let i = 0; i < toInsert.length; i += 50) {
    const chunk = toInsert.slice(i, i + 50)
    const { error } = await supabase.from('rsa_prospects').insert(chunk)
    if (error) {
      console.error('[CSV Import] batch insert error:', error.message)
      errors.push({ row: 0, error: `Batch insert failed: ${error.message}` })
    } else {
      imported += chunk.length
    }
  }

  return NextResponse.json({ imported, duplicates, errors, total: leads.length })
}