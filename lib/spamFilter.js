// lib/spamFilter.js
// Single source of truth for website form spam detection.
// Used by /api/contact (blocks the submission) and /api/contact/notify
// (refuses to text the team about anything that looks like spam).
//
// How it decides:
//  1. Hard signals block on their own (honeypot, the "Gould St" bot address,
//     gibberish names/emails). These never show up on real homeowner requests.
//  2. Everything else is scored. Sales pitches stack several phrases ("SEO",
//     "audit", "book a time", a link...), homeowners almost never hit more than one.
//     A submission is blocked only when it reaches BLOCK_SCORE.
//
// Blocked submissions are NOT thrown away. /api/contact saves them to
// rsa_blocked_submissions so they can be reviewed and moved back to Requests
// from https://www.waterhelpme.com/admin/contacts/blocked

export const BLOCK_SCORE = 2

// Sales/vendor pitch phrases. Each distinct match adds 1 point.
// Kept to phrases a homeowner asking for an estimate would not normally write.
const PITCH_PHRASES = [
  // SEO / marketing
  'seo', 'search engine', 'google ranking', 'rank higher', 'ranking on google', 'ranking as strongly',
  'first page', 'page one', 'search visibility', 'your visibility', 'listing appeared', 'google maps search', 'search results', 'organic traffic', 'more traffic',
  'backlink', 'link building', 'domain authority', 'audit', 'google maps ranking', 'local google searches',
  'reputation management', 'more reviews', 'bad reviews', 'remove bad reviews',
  'digital marketing', 'marketing agency', 'social media management', 'web design', 'redesign',
  'website design', 'conversion', 'your ads', 'ppc', 'google ads', 'facebook ads',
  'lead generation', 'qualified leads', 'leads straight', 'verified leads', 'b2b',
  // AI / software pitches
  'ai receptionist', 'ai employee', 'ai agent', 'ai chatbot', 'built a tool', 'custom ai', 'live demo',
  // Money / funding
  'working capital', 'line of credit', 'sba', 'funded within', 'business funding', 'funding for',
  'merchant cash', 'no credit check',
  // Directories, awards, listings, supplies
  'trusted business award', 'nominate', 'claim it', 'your listing', 'get listed', 'directory',
  'postcard', 'supplier', 'wholesal', 'importer', 'estimating services', 'material take-off',
  'take-off services', 'freelance writer', 'virtual assistant', 'outsourc', 'offshore', 'staffing',
  // Partnership / collaboration bait
  'potential collaboration', 'explore a potential', 'mutually beneficial', 'industry partners',
  'expanding our network', 'our company portfolio',
  // Pitch mechanics
  'i help businesses', 'i help small businesses', 'i help websites', 'we help businesses',
  'help businesses like', 'businesses like yours', 'i specialize in helping', 'we specialize in',
  'book a time', 'book a consultation', 'grab a time', 'schedule a time on my calendar', 'calendly',
  'chilipiper', '20-minute demo', '10 minute call', '15-minute', 'quick walkthrough',
  'would you like me to send', 'should i send', 'shall i send', 'can i send you', 'let me know if you\'d like me to send',
  'reply "', 'reply “', 'reply yes', 'reply sure', 'reply stop', 'just reply and',
  'unsubscribe', '/unsub', 'opt out', 'opt-out', 'not interested?',
  'i know this form is for customers', 'sorry for reaching out through your website form',
  'not a sales call', 'no obligation', 'free quick audit', 'pricing & examples',
]

// Pitch phrases that need whole-word matching (short tokens that hide inside other words).
const WORD_PHRASES = new Set(['seo', 'sba', 'ppc', 'b2b'])

// A link in the message is a soft signal (1 point). Homeowners sometimes link an
// inspection report, so a link alone never blocks.
const LINK_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|biz|info|xyz|site|online|ai|app)\b)/i

// The recurring SEO bot always submits the street "Gould St" with no number.
const GOULD_BOT_ADDRESS = /^\s*gould\s*st\.?\s*$/i

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function phraseMatches(text, phrase) {
  if (WORD_PHRASES.has(phrase)) return new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'i').test(text)
  return text.includes(phrase)
}

function checkName(name) {
  if (!name) return null
  const transitions = (name.match(/[A-Z][a-z]|[a-z][A-Z]/g) || []).length
  if (transitions > 6) return 'gibberish_name'
  const words = name.split(/\s+/)
  for (const word of words) {
    // e.g. "xkQZtrPa": mixed-case runs of 3+ capitals inside a word
    if (word.length > 5 && /[a-z][A-Z]{3,}/.test(word)) return 'gibberish_name'
  }
  return null
}

function checkEmail(email) {
  if (!email) return null
  const localPart = email.split('@')[0] || ''
  const dotCount = (localPart.match(/\./g) || []).length
  if (dotCount >= 4) return 'dotted_email'
  const segments = localPart.split('.')
  const tinySegments = segments.filter(s => s.length <= 2).length
  if (segments.length >= 4 && tinySegments >= 3) return 'fragmented_email'
  return null
}

// Full analysis. Returns { blocked, reason, score, matches }.
// fields: { name, email, phone, address, message, service_type, referral_source, company }
// `company` is the hidden honeypot field. Real people never see it.
export function analyzeSubmission(fields = {}) {
  const { name, email, address, message, company } = fields
  const matches = []

  if (company && String(company).trim()) {
    return { blocked: true, reason: 'honeypot', score: 99, matches: ['honeypot'] }
  }
  if (address && GOULD_BOT_ADDRESS.test(String(address))) {
    return { blocked: true, reason: 'gould_st_bot', score: 99, matches: ['address: Gould St'] }
  }
  const nameReason = checkName(name)
  if (nameReason) return { blocked: true, reason: nameReason, score: 99, matches: [nameReason] }
  const emailReason = checkEmail(email)
  if (emailReason) return { blocked: true, reason: emailReason, score: 99, matches: [emailReason] }

  // Score free text a person typed (address, message). Names are left out so a real
  // name that happens to contain a phrase (e.g. "Seo-yeon") never counts. Dropdown
  // values (service_type, referral_source) are fixed options and never scored.
  const text = [address, message]
    .filter(v => typeof v === 'string' && v.trim())
    .join(' \n ')
    .toLowerCase()

  let score = 0
  for (const phrase of PITCH_PHRASES) {
    if (phraseMatches(text, phrase)) {
      score += 1
      matches.push(phrase)
    }
  }
  if (LINK_PATTERN.test(text)) {
    score += 1
    matches.push('link')
  }

  // A business email domain that is not a common mailbox provider, combined with
  // any pitch phrase, is a vendor. (Homeowners use gmail/yahoo/etc. or their own
  // domain, but never pair it with sales language.)
  if (score >= 1 && email && /@(?!gmail|yahoo|hotmail|outlook|aol|icloud|me\.com|live\.|msn|comcast|att\.net|bellsouth|proton|protonmail)[^@]+$/i.test(String(email))) {
    score += 1
    matches.push('business_email_with_pitch')
  }

  if (score >= BLOCK_SCORE) {
    return { blocked: true, reason: `pitch_score_${score}`, score, matches }
  }
  return { blocked: false, reason: null, score, matches }
}

// Back-compat helper: reason string if spam, otherwise null.
export function isSpam(fields = {}) {
  const result = analyzeSubmission(fields)
  return result.blocked ? result.reason : null
}
