// Where a lead came from, in one place, for every screen that shows it.
//
// Checked in this order:
//   1. Thumbtack and Facebook ad leads (they come in through their own pipes)
//   2. What the website saw when they arrived: Google search, Google ads,
//      Facebook, Instagram, Nextdoor, Yelp, ChatGPT, a link with ?utm_source=
//      (see lib/track.js)
//   3. What they picked for "How did you hear about us?" on the form
//   4. Website, or Added By Team
//
// For Instagram and Facebook profile links, use links that say where they are:
//   https://www.waterhelpme.com/?utm_source=instagram&utm_medium=social
//   https://www.waterhelpme.com/?utm_source=facebook&utm_medium=social
// Visits from inside the Instagram and Facebook apps are caught even without them.

export const LEAD_SOURCES = {
  thumbtack: { label: 'Thumbtack', cls: 'bg-sky-50 text-sky-700' },
  google: { label: 'Google', cls: 'bg-blue-50 text-blue-700' },
  google_ads: { label: 'Google Ads', cls: 'bg-blue-50 text-blue-700' },
  google_profile: { label: 'Google Profile', cls: 'bg-blue-50 text-blue-700' },
  facebook: { label: 'Facebook', cls: 'bg-indigo-50 text-indigo-700' },
  facebook_ad: { label: 'Facebook Ad', cls: 'bg-indigo-50 text-indigo-700' },
  instagram: { label: 'Instagram', cls: 'bg-pink-50 text-pink-700' },
  nextdoor: { label: 'Nextdoor', cls: 'bg-lime-50 text-lime-800' },
  yelp: { label: 'Yelp', cls: 'bg-red-50 text-red-700' },
  homeadvisor: { label: 'Angi / HomeAdvisor', cls: 'bg-orange-50 text-orange-700' },
  chatgpt: { label: 'ChatGPT', cls: 'bg-teal-50 text-teal-700' },
  ai: { label: 'AI Search', cls: 'bg-teal-50 text-teal-700' },
  bing: { label: 'Bing', cls: 'bg-cyan-50 text-cyan-700' },
  youtube: { label: 'YouTube', cls: 'bg-red-50 text-red-700' },
  tiktok: { label: 'TikTok', cls: 'bg-gray-100 text-gray-800' },
  called: { label: 'Called In', cls: 'bg-emerald-50 text-emerald-700' },
  referral: { label: 'Word Of Mouth', cls: 'bg-amber-50 text-amber-700' },
  yard_sign: { label: 'Yard Sign', cls: 'bg-amber-50 text-amber-700' },
  drove_by: { label: 'Drove By', cls: 'bg-amber-50 text-amber-700' },
  link: { label: 'Another Website', cls: 'bg-gray-100 text-gray-700' },
  website: { label: 'Website', cls: 'bg-emerald-50 text-emerald-700' },
  team: { label: 'Added By Team', cls: 'bg-gray-100 text-gray-600' },
  imported: { label: 'Imported', cls: 'bg-gray-100 text-gray-600' },
}

// The website's own read of the visit (attribution.source / medium).
function fromVisit(a) {
  const s = String(a?.source || '').toLowerCase()
  const m = String(a?.medium || '').toLowerCase()
  if (!s || s === 'direct' || s === '(direct)') return null
  if (s === 'google' || s === 'google.com') return /cpc|paid|ppc|ads/.test(m) ? 'google_ads' : 'google'
  if (s === 'gbp' || s === 'google_business' || s === 'gmb' || s === 'google-business-profile') return 'google_profile'
  if (/^(facebook|fb|m\.facebook\.com|l\.facebook\.com)$/.test(s)) return /cpc|paid|ads/.test(m) ? 'facebook_ad' : 'facebook'
  if (/^(instagram|ig|l\.instagram\.com)$/.test(s)) return 'instagram'
  if (s === 'meta' || s === 'meta_ads') return 'facebook_ad'
  if (s === 'nextdoor') return 'nextdoor'
  if (s === 'yelp') return 'yelp'
  if (s === 'thumbtack') return 'thumbtack'
  if (s === 'homeadvisor' || s === 'angi') return 'homeadvisor'
  if (s === 'chatgpt' || s === 'openai') return 'chatgpt'
  if (s === 'perplexity' || s === 'claude' || s === 'gemini' || m === 'ai') return 'ai'
  if (s === 'bing') return 'bing'
  if (s === 'youtube') return 'youtube'
  if (s === 'tiktok') return 'tiktok'
  if (/yahoo|duckduckgo/.test(s)) return 'google' // other search engines read as search
  return 'link'
}

// Their answer to "How did you hear about us?"
function fromAnswer(answer) {
  const a = String(answer || '').toLowerCase()
  if (!a) return null
  if (a.includes('google')) return 'google'
  if (a.includes('instagram')) return 'instagram'
  if (a.includes('facebook')) return 'facebook'
  if (a.includes('nextdoor')) return 'nextdoor'
  if (a.includes('yelp')) return 'yelp'
  if (a.includes('thumbtack')) return 'thumbtack'
  if (a.includes('angi') || a.includes('homeadvisor')) return 'homeadvisor'
  if (a.includes('chatgpt') || /\bai\b/.test(a)) return 'chatgpt'
  if (a.includes('referral') || a.includes('word of mouth') || a.includes('friend') || a.includes('neighbor')) return 'referral'
  if (a.includes('sign')) return 'yard_sign'
  if (a.includes('drove') || a.includes('truck')) return 'drove_by'
  return null
}

export function leadSource(c) {
  if (!c) return { key: 'website', ...LEAD_SOURCES.website }
  const src = String(c.source || '').toLowerCase()
  let key = null
  if (src === 'thumbtack') key = 'thumbtack'
  else if (src === 'phone') key = 'called'
  else if (src === 'meta_ads' || src === 'facebook') key = 'facebook_ad'
  if (!key) key = fromVisit(c.attribution)
  if (!key) key = fromAnswer(c.referral_source)
  if (!key) key = src === 'admin' || src === 'calendar' || src === 'manual' ? 'team' : src === 'csv_import' ? 'imported' : 'website'
  const base = LEAD_SOURCES[key]
  let label = base.label
  if (key === 'link' && c.attribution?.source) label = String(c.attribution.source).replace(/^www\./, '')
  // What they said on the form, when it adds something the visit did not show.
  const said = c.referral_source && fromAnswer(c.referral_source) !== key && !/^other$/i.test(c.referral_source) ? c.referral_source : null
  return { key, label, cls: base.cls, said }
}
