// Signed login sessions for the admin panel and the crew time clock.
//
// After a correct username and password, the server sets an httpOnly cookie
// holding the user's id, role and permissions, signed with a key only the
// server knows. The browser can't read or change it, so API routes can trust
// who is calling. Works in both the proxy and in route handlers (Web Crypto).

export const SESSION_COOKIE = 'rsa_session'
export const SESSION_DAYS = 14

const enc = new TextEncoder()
let keyPromise = null

// The signing key is derived from a server-only secret that is already set
// in the hosting environment, so no new setting is needed.
function getKey() {
  if (!keyPromise) {
    const base = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
    if (!base) throw new Error('No server secret available for sessions')
    keyPromise = crypto.subtle.digest('SHA-256', enc.encode('rsa-session-v1:' + base))
      .then(raw => crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']))
  }
  return keyPromise
}

const b64url = (buf) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64url = (str) => {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// Generic signed token: { ...payload, exp } (exp in seconds).
export async function signToken(payload, seconds) {
  const body = b64url(enc.encode(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + seconds })))
  const sig = await crypto.subtle.sign('HMAC', await getKey(), enc.encode(body))
  return body + '.' + b64url(sig)
}

export async function verifyToken(token) {
  try {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null
    const [body, sig] = token.split('.')
    const ok = await crypto.subtle.verify('HMAC', await getKey(), fromB64url(sig), enc.encode(body))
    if (!ok) return null
    const data = JSON.parse(new TextDecoder().decode(fromB64url(body)))
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null
    return data
  } catch {
    return null
  }
}

// Session for a logged-in user. Only what access checks need goes in it.
export async function createSession(user) {
  const perms = {}
  for (const [k, v] of Object.entries(user.permissions || {})) if (v === true) perms[k] = true
  return signToken({ kind: 'session', uid: user.id, role: user.role, perms }, SESSION_DAYS * 86400)
}

export async function readSession(request) {
  const raw = request.cookies?.get?.(SESSION_COOKIE)?.value
  const data = await verifyToken(raw)
  return data && data.kind === 'session' ? data : null
}

export function sessionCookie(token) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  }
}

export function clearedSessionCookie() {
  return { name: SESSION_COOKIE, value: '', httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 }
}

export const can = (session, perm) => !!session && (session.role === 'admin' || session.perms?.[perm] === true)
