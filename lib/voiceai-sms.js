// Sends a text FROM RSA's AI receptionist number through the VoiceAI Connect
// API (POST /api/v1/clients/:id/messages). Customers see one number for calls
// and texts, and their replies land in RSA's receptionist Messages inbox.
//
// Env (Vercel):
//   VOICEAI_API_KEY        a read_write API key from the VoiceAI Connect agency
//                          (Settings > API). Server-side only, never NEXT_PUBLIC.
//   VOICEAI_RSA_CLIENT_ID  RSA's client id in VoiceAI Connect
//   VOICEAI_API_BASE       optional, defaults to https://api.myvoiceaiconnect.com/api/v1

const API_BASE = process.env.VOICEAI_API_BASE || 'https://api.myvoiceaiconnect.com/api/v1'

export function voiceAiTextingReady() {
  return !!(process.env.VOICEAI_API_KEY && process.env.VOICEAI_RSA_CLIENT_ID)
}

// Returns { ok: true, id, status } or { ok: false, type, error, retryAfterMs, nextAllowedAt }.
// Waits and retries (up to 3 times) when VoiceAI asks to slow down.
export async function sendFromReceptionist({ to, body, label = 'Reviews', idempotencyKey, sendWindow }) {
  if (!voiceAiTextingReady()) {
    return { ok: false, type: 'not_configured', error: 'Texting is not connected yet (VoiceAI Connect key or client id missing).' }
  }
  const url = `${API_BASE}/clients/${encodeURIComponent(process.env.VOICEAI_RSA_CLIENT_ID)}/messages`
  const payload = { to, body, label, idempotency_key: idempotencyKey || undefined, send_window: sendWindow || undefined }

  for (let attempt = 0; attempt < 4; attempt++) {
    let res, data
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.VOICEAI_API_KEY}` },
        body: JSON.stringify(payload),
      })
      data = await res.json().catch(() => ({}))
    } catch (e) {
      // Network blip: the idempotency key makes a retry safe (no double text).
      if (attempt < 3) { await sleep(1000); continue }
      return { ok: false, type: 'network', error: e.message || 'Could not reach VoiceAI Connect' }
    }

    if (res.ok) return { ok: true, id: data?.data?.id || null, status: data?.data?.status || 'sent' }

    const type = data?.error?.type || `http_${res.status}`
    if (type === 'sending_too_fast' && attempt < 3) {
      await sleep(Math.min(Number(data.retry_after_ms) || 1500, 5000) + 100)
      continue
    }
    return {
      ok: false,
      type,
      error: data?.error?.message || `VoiceAI Connect returned ${res.status}`,
      nextAllowedAt: data?.next_allowed_at || null,
    }
  }
  return { ok: false, type: 'sending_too_fast', error: 'VoiceAI Connect kept asking to slow down. Try again in a minute.' }
}

// Errors that will hit every remaining contact the same way, so the batch stops.
export const STOP_BATCH_TYPES = new Set([
  'not_configured', 'authentication_error', 'texting_not_enabled', 'upgrade_required', 'insufficient_scope',
  'account_suspended', 'client_inactive', 'no_number', 'plan_locked', 'outside_sending_hours', 'daily_limit_reached',
  'rate_limit_exceeded', 'not_found',
])

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

// Read helper for the inbox: GET a path under RSA's client, e.g. '/conversations'.
// Returns { ok, data } or { ok: false, error }.
export async function voiceAiClientGet(path, params = {}) {
  if (!voiceAiTextingReady()) return { ok: false, type: 'not_configured', error: 'Texting is not connected yet.' }
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString()
  const url = `${API_BASE}/clients/${encodeURIComponent(process.env.VOICEAI_RSA_CLIENT_ID)}${path}${qs ? `?${qs}` : ''}`
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.VOICEAI_API_KEY}` }, cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, type: data?.error?.type || `http_${res.status}`, error: data?.error?.message || `VoiceAI Connect returned ${res.status}` }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, type: 'network', error: e.message || 'Could not reach VoiceAI Connect' }
  }
}

export async function voiceAiClientPost(path, body = {}) {
  if (!voiceAiTextingReady()) return { ok: false, type: 'not_configured', error: 'Texting is not connected yet.' }
  const url = `${API_BASE}/clients/${encodeURIComponent(process.env.VOICEAI_RSA_CLIENT_ID)}${path}`
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.VOICEAI_API_KEY}` }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, type: data?.error?.type || `http_${res.status}`, error: data?.error?.message || `VoiceAI Connect returned ${res.status}` }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, type: 'network', error: e.message || 'Could not reach VoiceAI Connect' }
  }
}
