import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { STAGE_KEYS, normalizeStage, todayET } from '../../../lib/pipeline'
import { analyzeSubmission, aiSolicitationCheck } from '../../../lib/spamFilter'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Jobs are now created by "Convert To Job" (/api/admin/estimates), which links the
// job to the record. This older automatic path is kept for reference but switched off
// so a job is never created twice.
const AUTO_JOB_STATUSES = []

async function createAutoJob(contactRow) {
  try {
    const jobAddress = contactRow.address || contactRow.name || 'No address'
    const jobClient = contactRow.name || ''

    const { data: existingJob } = await supabase
      .from('rsa_jobs')
      .select('id')
      .eq('address', jobAddress)
      .eq('client', jobClient)
      .limit(1)
      .maybeSingle()

    if (existingJob) {
      return { created: false, reason: 'already_exists', job_id: existingJob.id }
    }

    const { data: newJob, error: jobError } = await supabase.from('rsa_jobs').insert([{
      address: jobAddress,
      client: jobClient,
      notes: contactRow.service_type || null,
      description: contactRow.service_type || null,
      date_start: contactRow.scheduled_date || null,
      date_end: null,
      status: 'active',
      labor: 0,
      material: 0,
      gas: 0,
      misc: 0,
      revenue: 0,
      taxes: 0,
      payment_method: null,
    }]).select().single()

    if (jobError) {
      console.error('[AUTO-JOB] Failed:', jobError.message)
      return { created: false, error: jobError.message }
    }

    console.log(`[AUTO-JOB] Created job ${newJob.id} for ${jobClient} at ${jobAddress}`)
    return { created: true, job_id: newJob.id }
  } catch (jobErr) {
    console.error('[AUTO-JOB] Error:', jobErr)
    return { created: false, error: jobErr.message }
  }
}

export async function POST(request) {
  try {
    const body = await request.json()
    const { name, email, phone, service_type, message, source, address, referral_source, initial_status, company, attribution, elapsed_ms } = body
    if (!name || !phone || !service_type) return NextResponse.json({ error: 'Missing required fields (name, phone, service type)' }, { status: 400 })

    const isManualEntry = source === 'calendar' || source === 'manual' || source === 'admin'
    if (!isManualEntry) {
      if (!email) return NextResponse.json({ error: 'Missing email' }, { status: 400 })
      let verdict = analyzeSubmission({ name, email, phone, address, message, service_type, referral_source, company })

      // Bots fill and send the form in about a second. People cannot.
      // (Only checked when the form reports it, so older cached pages still work.)
      if (!verdict.blocked && typeof elapsed_ms === 'number' && elapsed_ms >= 0 && elapsed_ms < 1500) {
        verdict = { blocked: true, reason: 'too_fast', score: 99, matches: [`sent ${Math.round(elapsed_ms)}ms after the form opened`] }
      }

      // Anything the visitor typed gets a second look from AI, which catches sales
      // pitches worded in ways the keyword rules have not seen yet.
      if (!verdict.blocked && message) {
        const ai = await aiSolicitationCheck({ name, email, service_type, address, message, ruleScore: verdict.score, ruleMatches: verdict.matches })
        if (ai && ai.type === 'solicitation' && ai.confidence >= 0.75) {
          verdict = { blocked: true, reason: 'ai_solicitation', score: Math.round(ai.confidence * 100), matches: [...verdict.matches, `AI: ${ai.why}`] }
        }
      }

      if (verdict.blocked) {
        console.log(`[SPAM BLOCKED] reason=${verdict.reason} matches=${verdict.matches.join('|')} name="${name}" email="${email}" address="${address || ''}"`)
        // Keep a copy so a real person caught by mistake can be moved back to Requests
        // from https://www.waterhelpme.com/admin/contacts/blocked. Honeypot hits are pure
        // bots, so those are not stored.
        if (verdict.reason !== 'honeypot') {
          const { error: blockedError } = await supabase.from('rsa_blocked_submissions').insert([{
            name: name || null,
            email: email || null,
            phone: phone || null,
            address: address || null,
            message: message || null,
            service_type: service_type || null,
            referral_source: referral_source || null,
            source: source || 'website',
            reason: verdict.reason,
            score: verdict.score,
            matches: verdict.matches,
          }])
          if (blockedError) console.error('[SPAM BLOCKED] failed to store:', blockedError.message)
        }
        // Respond like a normal success so bots don't learn they were filtered. No contact, no text.
        return NextResponse.json({ success: true })
      }
    }

    // Validate initial_status against the pipeline single source of truth. Only admin/manual sources can set this.
    // Every website request starts as an Estimate with a follow-up due today.
    const wanted = initial_status ? normalizeStage(initial_status) : 'estimate'
    const status = (isManualEntry && STAGE_KEYS.includes(wanted)) ? wanted : 'estimate'

    const insertData = { name, email: email || null, phone, service_type, message: message || null, source: source || 'website', status, next_follow_up: status === 'estimate' ? todayET() : null }
    if (address) insertData.address = address
    if (referral_source) insertData.referral_source = referral_source
    // Where the website lead came from (traffic source, landing page, device, which form)
    if (attribution && typeof attribution === 'object' && !Array.isArray(attribution)) {
      const a = {}
      for (const [k, v] of Object.entries(attribution).slice(0, 15)) {
        if (typeof v === 'string') a[k.slice(0, 30)] = v.slice(0, 300)
      }
      if (Object.keys(a).length) insertData.attribution = a
    }

    const { data, error } = await supabase.from('contact_submissions').insert([insertData]).select().single()
    if (error) { console.error('Supabase error:', error); return NextResponse.json({ error: 'Failed to submit form' }, { status: 500 }) }

    try {
      let isDuplicate = false
      if (email && email !== 'noemail@placeholder.com') {
        const { data: existing } = await supabase
          .from('rsa_prospects')
          .select('id')
          .eq('email', email.toLowerCase().trim())
          .limit(1)
          .maybeSingle()
        if (existing) isDuplicate = true
      }

      if (!isDuplicate) {
        const prospectData = {
          name,
          email: (email && email !== 'noemail@placeholder.com') ? email : null,
          phone: phone !== '0000000000' ? phone : null,
          source: source || 'website',
          status: 'new',
          notes: service_type + (address ? ' - ' + address : '') + (message ? ' - ' + message : ''),
          area: service_type,
          address: address || null,
        }
        const { error: prospectError } = await supabase.from('rsa_prospects').insert([prospectData])
        if (prospectError) console.error('Auto-create contact error:', prospectError.message)
        else console.log(`[AUTO-CONTACT] Created contact for ${name} (${email || 'no email'}) from ${source || 'website'}`)
      } else {
        console.log(`[AUTO-CONTACT] Skipped duplicate for ${email}`)
      }
    } catch (prospectErr) {
      console.error('Auto-create contact failed:', prospectErr)
    }

    return NextResponse.json({ success: true, data })
  } catch (error) { console.error('API error:', error); return NextResponse.json({ error: 'Internal server error' }, { status: 500 }) }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const userId = searchParams.get('user_id')
    const userRole = searchParams.get('user_role')

    let query = supabase.from('contact_submissions').select('*, assigned_user:rsa_users!contact_submissions_assigned_to_fkey(id, name, username)').order('created_at', { ascending: false })
    if (status && status !== 'all') query = query.eq('status', status)
    if (userId && userRole === 'member') query = query.eq('assigned_to', userId)

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ data })
  } catch (error) { return NextResponse.json({ error: 'Internal server error' }, { status: 500 }) }
}

export async function PATCH(request) {
  try {
    const body = await request.json()
    const { id, status, notes, next_follow_up, scheduled_date, scheduled_time, quoted_amount, address, close_reason, assigned_to } = body
    if (!id) return NextResponse.json({ error: 'Missing submission ID' }, { status: 400 })

    const updateData = {}
    if (status) updateData.status = normalizeStage(status)
    if (notes !== undefined) updateData.notes = notes
    if (next_follow_up !== undefined) updateData.next_follow_up = next_follow_up
    if (scheduled_date !== undefined) updateData.scheduled_date = scheduled_date
    if (scheduled_time !== undefined) updateData.scheduled_time = scheduled_time
    if (quoted_amount !== undefined) updateData.quoted_amount = quoted_amount
    if (address !== undefined) updateData.address = address
    if (close_reason !== undefined) updateData.close_reason = close_reason
    if (assigned_to !== undefined) updateData.assigned_to = assigned_to || null

    const { data, error } = await supabase.from('contact_submissions').update(updateData).eq('id', id).select('*, assigned_user:rsa_users!contact_submissions_assigned_to_fkey(id, name, username)').single()

    if (error) {
      const { data: fallbackData } = await supabase.from('contact_submissions').select('*').eq('id', id).single()
      if (!fallbackData) return NextResponse.json({ error: error.message }, { status: 500 })
      let autoJobResult = null
      if (AUTO_JOB_STATUSES.includes(status)) {
        autoJobResult = await createAutoJob(fallbackData)
      }
      return NextResponse.json({ success: true, data: fallbackData, autoJob: autoJobResult })
    }

    let autoJobResult = null
    if (AUTO_JOB_STATUSES.includes(status) && data) {
      autoJobResult = await createAutoJob(data)
    }

    return NextResponse.json({ success: true, data, autoJob: autoJobResult })
  } catch (error) { console.error('API error:', error); return NextResponse.json({ error: 'Internal server error' }, { status: 500 }) }
}