// app/blog/[slug]/generated-post.js
//
// Helper component for rendering blog-farm generated posts.
// Called by the main [slug]/page.js when a slug doesn't exist in blogPosts.

import { createClient } from '@supabase/supabase-js'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import Link from 'next/link'
import './generated-post.css'

const blogSupabase = createClient(
  process.env.BLOG_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.BLOG_SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
)

const CATEGORY_LABELS = {
  'foundation-repair': 'Foundation Repair',
  'basement-waterproofing': 'Basement Waterproofing',
  'crawl-space': 'Crawl Space',
  'drainage': 'Drainage',
  'concrete-repair': 'Concrete Repair',
  'water-damage': 'Water Damage',
  'guide': 'Guide',
}

const SITE_URL = 'https://www.waterhelpme.com'
const BUSINESS_ID = `${SITE_URL}/#business`

const CATEGORY_IMAGE = {
  'foundation-repair': '/images/foundation-repair-atlanta.png',
  'basement-waterproofing': '/images/portfolio/basement-waterproofing-interior.png',
  'crawl-space': '/images/portfolio/crawl-space-encapsulation-vapor-barrier.png',
  'drainage': '/images/portfolio/french-drain-pipe-installation.png',
  'concrete-repair': '/images/portfolio/concrete-pad-finishing.png',
  'water-damage': '/images/portfolio/basement-waterproofing-interior.png',
}

// The post's own first photo is its search and share image; the category photo is the fallback.
function postImageUrl(post) {
  const first = (post.html_content || '').match(/<img[^>]+src="([^"]+)"/i)
  if (first) return first[1].startsWith('http') ? first[1] : `${SITE_URL}${first[1]}`
  return `${SITE_URL}${CATEGORY_IMAGE[post.category] || '/images/og-image.jpg'}`
}

// The page builds all schema itself. Strip any script or style a post body carries
// (older farm posts embedded their own FAQPage JSON-LD, which doubled the FAQ markup).
function cleanHtml(html) {
  return (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
}

// dateModified only moves when the post was edited after its publish day.
function modifiedDate(post) {
  const published = post.publish_date || null
  const updated = post.updated_at ? new Date(post.updated_at).toISOString().split('T')[0] : null
  if (published && updated && updated > published) return updated
  return published || updated || undefined
}

// Plain text from a bit of post HTML.
function textOf(html) {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim()
}

// "In this guide" list, built from the post's own h2 ids.
function tableOfContents(html) {
  const items = []
  const re = /<h2[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi
  let m
  while ((m = re.exec(html)) !== null) {
    if (m[1] === 'faq-heading') continue
    items.push({ id: m[1], text: textOf(m[2]) })
  }
  return items
}

// Every outside page the post links to, listed once, so readers and AI search
// tools can see where each number and claim comes from.
function sourcesOf(html) {
  const seen = new Map()
  const re = /<a([^>]+)>([\s\S]*?)<\/a>/gi
  let m
  while ((m = re.exec(html)) !== null) {
    const href = m[1].match(/href="(https?:\/\/[^"]+)"/i)
    if (!href) continue
    const url = href[1]
    if (/waterhelpme\.com/i.test(url) || seen.has(url)) continue
    // A link's title attribute names the source (for example "NRMCA, Cracking Concrete Surfaces").
    const title = m[1].match(/title="([^"]+)"/i)
    let host = url
    try { host = new URL(url).hostname.replace(/^www\./, '') } catch {}
    seen.set(url, { url, host, text: title ? textOf(title[1]) : textOf(m[2]) })
  }
  return [...seen.values()]
}

function prettyDate(iso) {
  if (!iso) return null
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}

export function generatedPostMetadata(post) {
  const url = `${SITE_URL}/blog/${post.slug}`
  const description = post.meta_description || post.title
  return {
    title: post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description,
      url,
      type: 'article',
      publishedTime: post.publish_date || undefined,
      modifiedTime: modifiedDate(post),
      authors: ['Reliable Solutions Atlanta'],
      siteName: 'Reliable Solutions Atlanta',
      images: [{ url: postImageUrl(post) }],
    },
  }
}

export async function getGeneratedPost(slug) {
  try {
    const { data: biz } = await blogSupabase
      .from('blog_businesses').select('id').eq('slug', 'rsa').single()
    if (!biz) return null

    const { data: post } = await blogSupabase
      .from('blog_generated_posts')
      .select('title, slug, html_content, meta_description, primary_keyword, secondary_keywords, category, publish_date, updated_at, read_time, word_count, excerpt')
      .eq('business_id', biz.id)
      .eq('slug', slug)
      .eq('status', 'published')
      .single()

    return post
  } catch {
    return null
  }
}

export async function getGeneratedPostSlugs() {
  try {
    const { data: biz } = await blogSupabase
      .from('blog_businesses').select('id').eq('slug', 'rsa').single()
    if (!biz) return []

    const { data: posts } = await blogSupabase
      .from('blog_generated_posts')
      .select('slug')
      .eq('business_id', biz.id)
      .eq('status', 'published')

    return (posts || []).map(p => p.slug)
  } catch {
    return []
  }
}

export async function getGeneratedPostsForIndex() {
  try {
    const { data: biz } = await blogSupabase
      .from('blog_businesses').select('id').eq('slug', 'rsa').single()
    if (!biz) return []

    const { data: posts } = await blogSupabase
      .from('blog_generated_posts')
      .select('slug, title, meta_description, category, publish_date, read_time, word_count')
      .eq('business_id', biz.id)
      .eq('status', 'published')
      .order('publish_date', { ascending: false })

    const CATEGORY_IMAGE_POOLS = {
      'foundation-repair': [
        '/images/foundation-repair-atlanta.png',
        '/images/portfolio/foundation-repair-crew-working-atlanta.png',
        '/images/portfolio/foundation-excavation-crew.png',
        '/images/waterproofing-truck-atlanta-job-site.png',
      ],
      'basement-waterproofing': [
        '/images/portfolio/basement-waterproofing-interior.png',
        '/images/portfolio/exterior-waterproofing-membrane.png',
        '/images/waterproofing-truck-atlanta-job-site.png',
      ],
      'crawl-space': [
        '/images/portfolio/crawl-space-encapsulation-vapor-barrier.png',
        '/images/portfolio/crawl-space-mold-remediation.png',
        '/images/portfolio/basement-waterproofing-interior.png',
      ],
      'drainage': [
        '/images/portfolio/french-drain-pipe-installation.png',
        '/images/portfolio/drainage-gravel-install-brick-home.png',
        '/images/portfolio/exterior-waterproofing-membrane.png',
      ],
      'concrete-repair': [
        '/images/portfolio/concrete-pad-finishing.png',
        '/images/portfolio/foundation-excavation-crew.png',
        '/images/portfolio/foundation-repair-crew-working-atlanta.png',
      ],
      'water-damage': [
        '/images/portfolio/exterior-waterproofing-membrane.png',
        '/images/portfolio/basement-waterproofing-interior.png',
        '/images/waterproofing-truck-atlanta-job-site.png',
      ],
    }

    const ALL_IMAGES = [
      '/images/foundation-repair-atlanta.png',
      '/images/portfolio/foundation-repair-crew-working-atlanta.png',
      '/images/portfolio/foundation-excavation-crew.png',
      '/images/portfolio/basement-waterproofing-interior.png',
      '/images/portfolio/exterior-waterproofing-membrane.png',
      '/images/portfolio/crawl-space-encapsulation-vapor-barrier.png',
      '/images/portfolio/french-drain-pipe-installation.png',
      '/images/portfolio/concrete-pad-finishing.png',
      '/images/waterproofing-truck-atlanta-job-site.png',
    ]

    // Pick a deterministic image based on slug hash so same post always gets same image
    function pickImage(slug, category) {
      const pool = CATEGORY_IMAGE_POOLS[category] || ALL_IMAGES
      let hash = 0
      for (let i = 0; i < slug.length; i++) {
        hash = ((hash << 5) - hash) + slug.charCodeAt(i)
        hash |= 0
      }
      return pool[Math.abs(hash) % pool.length]
    }

    return (posts || []).map(p => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.meta_description || '',
      category: CATEGORY_LABELS[p.category] || p.category || 'Guide',
      date: p.publish_date
        ? new Date(`${p.publish_date}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
        : 'April 2026',
      readTime: p.read_time || `${Math.ceil((p.word_count || 2000) / 200)} min read`,
      image: pickImage(p.slug, p.category),
      generated: true,
    }))
  } catch {
    return []
  }
}

// Up to 4 neighbors for a post: same topic first (hand-built and newer posts), then the newest others.
async function relatedFor(post, handbuiltPosts) {
  const label = CATEGORY_LABELS[post.category] || post.category
  const newer = (await getGeneratedPostsForIndex()).filter(p => p.slug !== post.slug)
  const older = (handbuiltPosts || []).filter(p => p.slug !== post.slug)
  const same = [
    ...newer.filter(p => p.category === label).map(p => ({ slug: p.slug, title: p.title, category: p.category })),
    ...older.filter(p => p.category === label),
  ]
  const rest = newer.filter(p => p.category !== label).map(p => ({ slug: p.slug, title: p.title, category: p.category }))
  const picked = [...same, ...rest].slice(0, 4)
  // Keep rows full: show 4 or 2, never an odd leftover.
  return picked.length >= 4 ? picked : picked.slice(0, picked.length - (picked.length % 2))
}

export async function GeneratedPostPage({ post, handbuiltPosts }) {
  const category = CATEGORY_LABELS[post.category] || post.category || 'Guide'
  const html = cleanHtml(post.html_content)
  const url = `${SITE_URL}/blog/${post.slug}`
  const publishDate = post.publish_date
    ? new Date(`${post.publish_date}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

  const modified = modifiedDate(post)
  const updatedDate = modified && post.publish_date && modified > post.publish_date ? prettyDate(modified) : null
  const toc = tableOfContents(html)
  const sources = sourcesOf(html)
  const related = await relatedFor(post, handbuiltPosts)

  // Extract FAQ items for schema
  const faqItems = []
  const patterns = [
    /<(?:h3|h4|button)[^>]*class="faq-question"[^>]*>([\s\S]*?)<\/(?:h3|h4|button)>[\s\S]*?<(?:p|div)[^>]*class="faq-answer[^"]*"[^>]*>([\s\S]*?)<\/(?:p|div)>/gi,
    /<div[^>]*class="faq-item"[^>]*>[\s\S]*?<(?:h3|strong)[^>]*>([\s\S]*?)<\/(?:h3|strong)>\s*<p[^>]*>([\s\S]*?)<\/p>/gi,
  ]
  for (const regex of patterns) {
    let m
    while ((m = regex.exec(html)) !== null) {
      const q = m[1].replace(/<[^>]*>/g, '').trim()
      const a = m[2].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
      if (q && a) faqItems.push({ question: q, answer: a })
    }
    if (faqItems.length > 0) break
  }

  // One connected graph. Author and publisher point at the business entity that
  // app/layout.js defines once for the whole site (HomeAndConstructionBusiness).
  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: post.title,
        description: post.meta_description || post.title,
        image: [postImageUrl(post)],
        datePublished: post.publish_date || undefined,
        dateModified: modified,
        author: { '@type': 'Organization', '@id': BUSINESS_ID, name: 'Reliable Solutions Atlanta', url: `${SITE_URL}/about` },
        publisher: { '@id': BUSINESS_ID },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        isPartOf: { '@type': 'Blog', '@id': `${SITE_URL}/blog#blog`, name: 'Reliable Solutions Atlanta Blog', url: `${SITE_URL}/blog` },
        ...(post.primary_keyword ? { about: post.primary_keyword } : {}),
        ...(sources.length > 0 ? { citation: sources.map(src => src.url) } : {}),
        url,
        wordCount: post.word_count || undefined,
        articleSection: category,
        inLanguage: 'en-US',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
      ...(faqItems.length > 0 ? [{
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: faqItems.map(faq => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      }] : []),
    ],
  }

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }} />
      <Header />

      <section className="py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link href="/blog" className="inline-flex items-center gap-2 text-[#115997] hover:text-[#273373] transition-colors mb-8">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16l-4-4m0 0l4-4m-4 4h18" />
            </svg>
            Back to Blog
          </Link>
          <div className="max-w-3xl">
            <span className="inline-block text-[#115997] text-sm font-semibold mb-4">{category}</span>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#273373] font-display mb-6">{post.title}</h1>
            <div className="w-24 h-1 bg-gradient-to-r from-[#115997] to-[#84d2f2] rounded-full mb-6"></div>
            <div className="post-byline">
              <span>By <Link href="/about">Reliable Solutions Atlanta</Link></span>
              <span className="post-byline-dot">&bull;</span>
              <span>Published <time dateTime={post.publish_date || undefined}>{publishDate}</time></span>
              {updatedDate && (
                <>
                  <span className="post-byline-dot">&bull;</span>
                  <span>Updated <time dateTime={modified}>{updatedDate}</time></span>
                </>
              )}
              <span className="post-byline-dot">&bull;</span>
              <span>{post.read_time || `${Math.ceil((post.word_count || 2000) / 200)} min read`}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="pb-16 md:pb-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl generated-article">
            {toc.length >= 3 && (
              <nav className="post-toc" aria-label="In this guide">
                <p className="post-toc-title">In This Guide</p>
                <ol>
                  {toc.map(item => (
                    <li key={item.id}><a href={`#${item.id}`}>{item.text}</a></li>
                  ))}
                </ol>
              </nav>
            )}

            <div className="article-content" dangerouslySetInnerHTML={{ __html: html }} />

            {sources.length > 0 && (
              <section className="post-sources" aria-labelledby="sources-heading">
                <h2 id="sources-heading">Sources</h2>
                <ol>
                  {sources.map(src => (
                    <li key={src.url}>
                      <a href={src.url} target="_blank" rel="noopener">{src.text}</a>
                      <span className="post-source-host">{src.host}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section className="post-about" aria-labelledby="about-heading">
              <h2 id="about-heading">About Reliable Solutions Atlanta</h2>
              <p>
                Reliable Solutions Atlanta is a family owned waterproofing and foundation repair company serving Metro Atlanta since 2015.
                The team has over 20 years of experience, is BBB A+ accredited, IICRC certified, licensed and insured, and offers free inspections.
                Call or text <a href="tel:770-895-2039">770-895-2039</a> or <Link href="/about">learn more about us</Link>.
              </p>
            </section>

            {related.length > 0 && (
              <section className="post-related" aria-labelledby="related-heading">
                <h2 id="related-heading">Related Guides</h2>
                <div className="post-related-grid">
                  {related.map(r => (
                    <Link key={r.slug} href={`/blog/${r.slug}`} className="post-related-card">
                      <span className="post-related-tag">{r.category}</span>
                      <span className="post-related-title">{r.title}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-[#273373] font-display mb-4">Need Help With Your Home?</h2>
            <div className="w-24 h-1 bg-[#115997] mx-auto rounded-full mb-6"></div>
            <p className="text-gray-700 text-lg mb-8 max-w-2xl mx-auto">Our experts are ready to inspect your home and provide a free estimate. Don&apos;t let water damage get worse.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="tel:770-895-2039" className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#115997] text-white rounded-lg font-semibold hover:bg-[#273373] transition-all duration-200">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                Call 770-895-2039
              </a>
              <Link href="/contact" className="inline-flex items-center justify-center gap-2 px-8 py-4 border-2 border-[#115997] text-[#115997] rounded-lg font-semibold hover:bg-[#115997] hover:text-white transition-all duration-200">
                Request Free Estimate
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 bg-[#115997]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-white font-display italic">Quick & Reliable</h2>
              <p className="text-white/80 mt-1">Calls and texts answered 24/7</p>
            </div>
            <a href="tel:770-895-2039" className="inline-flex items-center gap-3 px-8 py-4 bg-[#84d2f2] text-[#273373] rounded-lg font-semibold hover:bg-white transition-all duration-200">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
              Call us 770-895-2039
            </a>
          </div>
        </div>
      </section>


      <Footer />
    </div>
  )
}