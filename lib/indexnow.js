// IndexNow: tells Bing (which also feeds ChatGPT Search and Copilot), Yandex
// and others the moment a page is added or changed, instead of waiting for
// the next crawl. The key is public by design; it proves the site owns the
// key file at https://www.waterhelpme.com/<key>.txt.
export const INDEXNOW_KEY = 'd03608a864110d279274743249389e8a'
const HOST = 'www.waterhelpme.com'

export async function pingIndexNow(paths = []) {
  const urlList = [...new Set(paths)].filter(Boolean).map(p => (p.startsWith('http') ? p : `https://${HOST}${p.startsWith('/') ? p : '/' + p}`))
  if (!urlList.length || process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return false
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`, urlList }),
    })
    return res.ok || res.status === 202
  } catch {
    return false
  }
}
