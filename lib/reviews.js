// Shared helpers for the Google review request feature.
// Used by the admin Reviews page (preview) and the send API (real messages),
// so what the preview shows is exactly what the customer receives.

export const DEFAULT_REVIEW_LINK = 'https://search.google.com/local/writereview?placeid=ChIJ3_v7FuK99YgRi8SgzSdePI0'

// Last 10 digits of a US phone number, or '' if it is not a usable number.
export function phoneKey(phone) {
  if (!phone) return ''
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length === 10) return digits
  if (digits.length === 11 && digits[0] === '1') return digits.slice(1)
  return ''
}

export function formatPhoneForSms(phone) {
  const key = phoneKey(phone)
  return key ? '+1' + key : null
}

export function formatPhoneDisplay(phone) {
  const key = phoneKey(phone)
  if (!key) return phone || ''
  return `(${key.slice(0, 3)}) ${key.slice(3, 6)}-${key.slice(6)}`
}

// "JOHN SMITH" -> "John", "mary-ann jones" -> "Mary-Ann", "" or an email -> null
export function firstNameFrom(name) {
  if (!name) return null
  const raw = String(name).trim()
  if (!raw || raw.includes('@')) return null
  const first = raw.split(/\s+/)[0].replace(/[^A-Za-z'\-]/g, '')
  if (!first || first.length < 2) return null
  const needsCasing = first === first.toUpperCase() || first === first.toLowerCase()
  if (!needsCasing) return first
  return first
    .toLowerCase()
    .split(/([\-'])/)
    .map(part => (part === '-' || part === "'") ? part : part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

// Fills {first_name} and {link}. A missing name becomes "there" so
// "Hi {first_name}," reads "Hi there," instead of "Hi ,".
export function personalizeMessage(template, { name, link }) {
  const first = firstNameFrom(name) || 'there'
  return String(template || '')
    .replace(/\{first_name\}/gi, first)
    .replace(/\{name\}/gi, first)
    .replace(/\{link\}/gi, link || '')
    .trim()
}

// GSM-7 messages are 160 chars in one segment, 153 per segment when split.
export function smsSegments(text) {
  const len = (text || '').length
  if (len === 0) return 0
  if (len <= 160) return 1
  return Math.ceil(len / 153)
}
