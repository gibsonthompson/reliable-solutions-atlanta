// Review link tracking.
//
// Every review text gets its own short link on our site, like
// https://www.waterhelpme.com/google-review/a7Kp2Qx. Tapping it opens our page for a split
// second, which notes the open, then sends them on to the Google review form.
// See app/google-review/[code]/route.js. The path says
// google-review so customers can tell where it goes before they tap.
//
// Why our own domain and not a link shortener (bit.ly and the like): carriers
// filter texts with shared shortener links much harder, and customers trust a
// link that matches the business.
//
// What "Opened" means: a real phone browser ran our page. Link previews
// (iMessage, Android, Facebook, carrier and email scanners) fetch the link too,
// but they either say who they are or do not run the page's script, so they
// never count as an open.

export const SITE = 'https://www.waterhelpme.com'
export const SAMPLE_CODE = 'a7Kp2Qx'

const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O, 1/l/I

export function newLinkCode(length = 7) {
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length]
  return out
}

export const REVIEW_PATH = '/google-review/'
export const trackedUrl = (code) => `${SITE}${REVIEW_PATH}${code}`

export const isLinkCode = (code) => /^[A-Za-z0-9]{5,12}$/.test(String(code || ''))

// Puts the tracked link where the Google review link is in a finished text.
const GOOGLE_LINK = /https?:\/\/(?:g\.page|goo\.gl|maps\.app\.goo\.gl|search\.google\.com|www\.google\.com|google\.com|maps\.google\.com)\/[^\s]*/i
export function swapReviewLink(body, reviewLink, tracked) {
  const text = String(body || '')
  if (reviewLink && text.includes(reviewLink)) return text.split(reviewLink).join(tracked)
  if (GOOGLE_LINK.test(text)) return text.replace(GOOGLE_LINK, tracked)
  return text
}

// Link previews, scanners and scripts. They fetch the link without a person.
const BOT = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebot|twitterbot|whatsapp|telegram|discord|slack|linkedin|embedly|quora|pinterest|vkshare|skypeuripreview|bitly|google-pagerenderer|googleother|google-read-aloud|preview|headless|phantom|lighthouse|curl|wget|python|java\/|go-http|okhttp|axios|node-fetch|undici|libwww|httpclient|scanner|proofpoint|mimecast|barracuda|urldefense/i
export function isPreviewBot(ua) {
  const s = String(ua || '').trim()
  if (s.length < 20) return true
  return BOT.test(s)
}

// An "open" this soon after the text went out is a carrier or phone scanner
// checking the link on delivery, not a person.
export const TOO_SOON_MS = 10 * 1000
