import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { verifyAdmin } from '../../../../lib/admin-auth'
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
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,brokerage.ilike.%${search}%,area.ilike.%${search}%,address.ilike.%${search}%`)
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

    // Bulk import. It can rewrite existing contacts, so it needs a signed-in
    // admin user (or one with the contacts permission).
    if (body.leads && body.columnMapping) {
      const auth = await verifyAdmin(request)
      if (auth.error) return auth.error
      const u = auth.user
      if (!u || !(u.role === 'admin' || u.permissions?.prospects === true || u.permissions?.messaging === true)) {
        return NextResponse.json({ error: 'Sign in again to import contacts.' }, { status: 401 })
      }
      return handleBulkImport(body)
    }

    // Single create
    const { name, email, phone, brokerage, area, address, source, notes } = body

    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('rsa_prospects')
      .insert([{ name, email, phone, brokerage, area, address: address || null, source: source || 'manual', notes }])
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
const VALID_COLUMNS = ['name', 'email', 'phone', 'brokerage', 'area', 'address', 'notes']

// Bulk CSV import handler
// Bulk import with duplicate merging.
//
// A row in the sheet that matches someone already in Contacts (same phone, or
// the same email when there is no phone match) is the same person. The sheet
// is usually the more detailed record (a customer list), so by default the
// existing contact is UPDATED with the sheet's info instead of the row being
// thrown away:
//   - a filled cell in the sheet wins; an empty cell never erases anything
//   - a value the sheet replaces is kept in the contact's notes ("Before import")
//   - sheet notes are added to the existing notes, not swapped in
//   - every existing record for that person is updated (repeat form fills)
// Rows that repeat inside the sheet itself are combined first.
// duplicateMode 'skip' keeps the old behavior (leave existing contacts alone).
// dryRun: true returns exactly what would happen, without writing anything.
const MERGE_FIELDS = ['name', 'email', 'phone', 'brokerage', 'area', 'address']
const FIELD_LABEL = { name: 'Name', email: 'Email', phone: 'Phone', brokerage: 'Company', area: 'Service', address: 'Address', notes: 'Notes' }

function sameValue(field, a, b) {
  if (field === 'phone') return phoneKey(a) && phoneKey(a) === phoneKey(b)
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
}

async function handleBulkImport({ leads, columnMapping, defaultSource, duplicateMode = 'update', dryRun = false }) {
  const errors = []
  const isCustomerList = defaultSource === 'customer_list'

  // 1. Sheet rows into clean records.
  const records = []
  for (let i = 0; i < leads.length; i++) {
    const row = leads[i]
    try {
      const rec = { _row: i + 2 }
      for (const [fieldKey, header] of Object.entries(columnMapping || {})) {
        if (!header || !String(header).trim()) continue
        const value = row[header] == null ? '' : String(row[header]).trim()
        if (!value) continue
        if (VALID_COLUMNS.includes(fieldKey)) rec[fieldKey] = value
        if (fieldKey === 'contact_name' && !rec.name) rec.name = value
      }
      if (!rec.name) { errors.push({ row: rec._row, error: 'Missing name' }); continue }
      if (rec.email) rec.email = rec.email.toLowerCase()
      records.push(rec)
    } catch (err) {
      errors.push({ row: i + 2, error: 'Parse error' })
    }
  }

  // 2. Combine rows that repeat inside the sheet (same phone or email).
  const merged = []
  const sheetByPhone = new Map()
  const sheetByEmail = new Map()
  let sheetRepeats = 0
  for (const rec of records) {
    const pk = phoneKey(rec.phone)
    const target = (pk && sheetByPhone.get(pk)) || (rec.email && sheetByEmail.get(rec.email)) || null
    if (target) {
      sheetRepeats++
      for (const f of [...MERGE_FIELDS]) if (rec[f] && !target[f]) target[f] = rec[f]
      if (rec.notes && !String(target.notes || '').includes(rec.notes)) target.notes = [target.notes, rec.notes].filter(Boolean).join('\n')
    } else {
      merged.push(rec)
      if (pk) sheetByPhone.set(pk, rec)
      if (rec.email) sheetByEmail.set(rec.email, rec)
    }
  }

  // 3. Match against existing contacts.
  const { data: existing, error: exErr } = await supabase
    .from('rsa_prospects')
    .select('id, name, email, phone, brokerage, area, address, notes, source, is_customer, created_at')
  if (exErr) return NextResponse.json({ error: exErr.message }, { status: 500 })

  const byPhone = new Map()
  const byEmail = new Map()
  for (const p of existing || []) {
    const pk = phoneKey(p.phone)
    if (pk) { if (!byPhone.has(pk)) byPhone.set(pk, []); byPhone.get(pk).push(p) }
    if (p.email) { const e = p.email.toLowerCase().trim(); if (!byEmail.has(e)) byEmail.set(e, []); byEmail.get(e).push(p) }
  }

  const toInsert = []
  const updates = []   // { ids, name, patch, changes }
  let unchanged = 0
  let skipped = 0
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  for (const rec of merged) {
    const pk = phoneKey(rec.phone)
    const matches = (pk && byPhone.get(pk)) || (rec.email && byEmail.get(rec.email)) || null

    if (!matches) {
      const row = { source: defaultSource || 'csv_import', status: 'new' }
      for (const f of VALID_COLUMNS) if (rec[f]) row[f] = rec[f]
      if (isCustomerList) row.is_customer = true
      toInsert.push(row)
      continue
    }

    if (duplicateMode === 'skip') { skipped++; continue }

    // Newest record first: it is the one shown in lists.
    const primary = [...matches].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
    const patch = {}
    const changes = []
    const replaced = []
    for (const f of MERGE_FIELDS) {
      const incoming = rec[f]
      if (!incoming) continue
      if (sameValue(f, primary[f], incoming)) continue
      // Same phone number written differently: keep the existing format.
      patch[f] = incoming
      changes.push({ field: FIELD_LABEL[f], from: primary[f] || null, to: incoming })
      if (primary[f]) replaced.push(`${FIELD_LABEL[f]}: ${primary[f]}`)
    }
    // Notes are added to each record's OWN notes (a person can have several
    // records with different notes), never replaced.
    const noteAdds = []
    if (rec.notes && !String(primary.notes || '').includes(rec.notes)) {
      noteAdds.push(rec.notes)
      changes.push({ field: 'Notes', from: null, to: rec.notes })
    }
    if (replaced.length) noteAdds.push(`Before import (${today}): ${replaced.join(', ')}`)
    if (isCustomerList && matches.some(m => !m.is_customer)) {
      patch.is_customer = true
      changes.push({ field: 'Past Customer', from: null, to: 'Yes' })
    }

    if (!Object.keys(patch).length && !noteAdds.length) { unchanged++; continue }
    updates.push({ records: matches.map(m => ({ id: m.id, notes: m.notes || '' })), name: rec.name || primary.name, patch, noteAdds, changes })
  }

  const summary = {
    total: leads.length,
    new_count: toInsert.length,
    update_count: updates.length,
    unchanged,
    skipped,
    sheet_repeats: sheetRepeats,
    errors,
  }

  if (dryRun) {
    return NextResponse.json({
      ...summary,
      dry_run: true,
      updates: updates.slice(0, 200).map(u => ({ name: u.name, records: u.records.length, changes: u.changes })),
    })
  }

  // 4. Write: new contacts in chunks, then each update.
  let imported = 0
  for (let i = 0; i < toInsert.length; i += 50) {
    const chunk = toInsert.slice(i, i + 50)
    const { error } = await supabase.from('rsa_prospects').insert(chunk)
    if (error) {
      console.error('[Import] insert error:', error.message)
      errors.push({ row: 0, error: `Saving new contacts failed: ${error.message}` })
    } else {
      imported += chunk.length
    }
  }
  let updated = 0
  for (const u of updates) {
    let ok = true
    for (const r of u.records) {
      const adds = u.noteAdds.filter(n => !r.notes.includes(n))
      const patch = { ...u.patch, updated_at: new Date().toISOString() }
      if (adds.length) patch.notes = [r.notes, ...adds].filter(Boolean).join('\n')
      const { error } = await supabase.from('rsa_prospects').update(patch).in('id', [r.id])
      if (error) { ok = false; errors.push({ row: 0, error: `Updating ${u.name} failed: ${error.message}` }) }
    }
    if (ok) updated++
  }

  // duplicates kept for older callers: everything that matched an existing contact.
  return NextResponse.json({ ...summary, imported, updated, duplicates: updated + unchanged + skipped, errors })
}