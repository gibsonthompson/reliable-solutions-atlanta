import { NextResponse } from 'next/server'
import { REMOVED_SLUGS } from './lib/retiredBlogPosts'

// Retired blog posts with no close match answer 410 Gone (not 404), which tells
// Google the page was removed on purpose so it drops it from the index sooner.
const REMOVED = new Set(REMOVED_SLUGS)

const GONE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Page Removed | Reliable Solutions Atlanta</title>
<style>
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f6f8;color:#1f2937;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
  .card{background:#fff;border-radius:16px;padding:40px 32px;max-width:520px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.06)}
  h1{color:#273373;font-size:26px;margin:0 0 12px;text-wrap:balance}
  p{color:#4b5563;line-height:1.6;margin:0 0 24px;text-wrap:pretty}
  .row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
  a{display:inline-block;padding:12px 20px;border-radius:10px;font-weight:600;text-decoration:none}
  .primary{background:#115997;color:#fff}.secondary{background:#eef2f7;color:#115997}
</style>
</head>
<body>
<div class="card">
<h1>This Article Has Been Removed</h1>
<p>We cleaned up our blog and this page is no longer available. Our guides on basement waterproofing, foundation repair, crawl spaces and drainage are still here, or call us at 770-895-2039 for a free inspection.</p>
<div class="row"><a class="primary" href="/blog">Browse Our Guides</a><a class="secondary" href="tel:770-895-2039">Call 770-895-2039</a></div>
</div>
</body>
</html>`

export function proxy(request) {
  const slug = request.nextUrl.pathname.replace(/^\/blog\//, '').replace(/\/$/, '')
  if (REMOVED.has(slug)) {
    return new NextResponse(GONE_HTML, {
      status: 410,
      headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
    })
  }
  return NextResponse.next()
}

export const config = {
  matcher: '/blog/:slug*',
}
