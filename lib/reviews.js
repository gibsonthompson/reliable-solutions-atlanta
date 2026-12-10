// Shared helpers for the Google review request feature.
// Used by the admin Reviews page (preview) and the send API (real messages),
// so what the preview shows is exactly what the customer receives.

export const DEFAULT_REVIEW_LINK = 'https://g.page/r/CYvEoM0nXjyNEBM/review'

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

// What to call someone in a text:
//   "JOHN SMITH" -> "John", "mary-ann jones" -> "Mary-Ann"
//   "Mr. McCrimmon" -> "Mr. McCrimmon" (a title keeps the last name)
//   "M. Uetsuki", "Voldaddy43", an email, or a one-word name that is just
//   their email handle ("Choisamm" for choisamm@gmail.com) -> null ("there")
const BUSINESS = /\b(llc|inc|corp|co|company|brothers|bros|group|realty|properties|property|holdings|construction|homes|management|services|partners|team)\b/i
const TITLES = { mr: 'Mr.', mrs: 'Mrs.', ms: 'Ms.', miss: 'Miss', dr: 'Dr.' }
const caseWord = (w) => {
  if (!(w === w.toUpperCase() || w === w.toLowerCase())) return w
  return w.toLowerCase().split(/([\-'])/).map(part => (part === '-' || part === "'") ? part : part.charAt(0).toUpperCase() + part.slice(1)).join('')
}
export function firstNameFrom(name, email) {
  if (!name) return null
  const raw = String(name).trim()
  if (!raw || raw.includes('@') || /\d/.test(raw)) return null
  const parts = raw.split(/\s+/)
  const title = TITLES[parts[0].replace(/\.$/, '').toLowerCase()]
  if (title) {
    const last = parts.slice(1).map(w => w.replace(/[^A-Za-z'\-]/g, '')).filter(Boolean).map(caseWord).join(' ')
    return last ? `${title} ${last}` : null
  }
  // A business, not a person ("Phillips Brothers", "Bablar Holdings LLC")
  if (BUSINESS.test(raw)) return null
  const first = parts[0].replace(/[^A-Za-z'\-]/g, '')
  if (!first || first.length < 2) return null
  // A couple ("Barry & Brenda", "Bret and Jina Hwang")
  if (parts.length >= 3 && /^(&|and)$/i.test(parts[1])) {
    const second = parts[2].replace(/[^A-Za-z'\-]/g, '')
    if (second.length >= 2) return `${caseWord(first)} and ${caseWord(second)}`
  }
  if (parts.length === 1 && email) {
    const handle = String(email).split('@')[0].toLowerCase().replace(/[^a-z]/g, '')
    if (handle && handle === first.toLowerCase().replace(/[^a-z]/g, '')) return null
  }
  return caseWord(first)
}

// Fills {first_name} and {link}. A missing name becomes "there" so
// "Hi {first_name}," reads "Hi there," instead of "Hi ,".
export function personalizeMessage(template, { name, link, email }) {
  const first = firstNameFrom(name, email) || 'there'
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
