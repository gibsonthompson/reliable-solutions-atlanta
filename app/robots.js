// robots.txt
// Search engines and AI search crawlers (Googlebot, Bingbot, OAI-SearchBot,
// ChatGPT-User, PerplexityBot, ClaudeBot and others) can read every public
// page. The API and the inner admin pages are closed. The admin sign-in page
// and the staff time clock stay crawlable on purpose: they answer with
// noindex, and a crawler has to be able to read that to drop them.
export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/'],
      },
    ],
    sitemap: 'https://www.waterhelpme.com/sitemap.xml',
    host: 'https://www.waterhelpme.com',
  }
}
