import { createClient } from '@supabase/supabase-js'

// Only pages with a real last-changed date carry one. Stamping every page
// with the deploy date teaches search engines to ignore lastmod entirely.
export default async function sitemap() {
  const baseUrl = 'https://www.waterhelpme.com'

  // Fetch generated blog posts from blog-farm Supabase
  let generatedBlogPosts = []
  try {
    const supabaseUrl = process.env.BLOG_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.BLOG_SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey)
      const { data: biz } = await supabase
        .from('blog_businesses').select('id').eq('slug', 'rsa').single()
      if (biz) {
        const { data: posts } = await supabase
          .from('blog_generated_posts')
          .select('slug, publish_date, updated_at')
          .eq('business_id', biz.id)
          .eq('status', 'published')
        generatedBlogPosts = (posts || []).map(p => ({
          url: `${baseUrl}/blog/${p.slug}`,
          ...((p.updated_at || p.publish_date) ? { lastModified: new Date(p.updated_at || p.publish_date) } : {}),
          changeFrequency: 'monthly',
          priority: 0.7,
        }))
      }
    }
  } catch { /* Supabase not configured yet — skip */ }

  return [
    // =============================================
    // MAIN PAGES
    // =============================================
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/our-services`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // SERVICE PAGES
    // =============================================
    { url: `${baseUrl}/basement-waterproofing`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // FOUNDATION REPAIR - CITY PAGES
    // =============================================
    { url: `${baseUrl}/foundation-repair/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/foundation-repair/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // BASEMENT WATERPROOFING - CITY PAGES
    // =============================================
    { url: `${baseUrl}/basement-waterproofing/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/basement-waterproofing/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // DRAINAGE - CITY PAGES
    // =============================================
    { url: `${baseUrl}/drainage/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/drainage/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // CRAWL SPACE ENCAPSULATION - CITY PAGES
    // =============================================
    { url: `${baseUrl}/crawl-space-encapsulation/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-encapsulation/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // CRAWL SPACE WATERPROOFING - CITY PAGES
    // =============================================
    { url: `${baseUrl}/crawl-space-waterproofing/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-waterproofing/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // CRAWL SPACE REPAIR - CITY PAGES
    // =============================================
    { url: `${baseUrl}/crawl-space-repair/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/crawl-space-repair/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // CONCRETE REPAIR - CITY PAGES
    // =============================================
    { url: `${baseUrl}/concrete-repair/lawrenceville`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/marietta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/roswell`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/alpharetta`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/decatur`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/sandy-springs`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/concrete-repair/stone-mountain`, changeFrequency: 'monthly', priority: 0.9 },

    // =============================================
    // SERVICE AREA PAGES
    // =============================================
    { url: `${baseUrl}/service-area`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/service-area/lawrenceville`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/marietta`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/roswell`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/alpharetta`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/decatur`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/sandy-springs`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/service-area/stone-mountain`, changeFrequency: 'monthly', priority: 0.8 },

    // =============================================
    // OTHER PAGES
    // =============================================
    { url: `${baseUrl}/portfolio`, changeFrequency: 'weekly', priority: 0.7 },

    // =============================================
    // BLOG INDEX
    // =============================================
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 },

    // =============================================
    // BLOG POSTS - Static (38 existing)
    // =============================================
    { url: `${baseUrl}/blog/water-in-basement-after-rain`, lastModified: new Date('2026-03-15'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/how-basement-waterproofing-works`, lastModified: new Date('2026-04-02'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/diy-vs-professional-waterproofing`, lastModified: new Date('2026-04-02'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/basement-waterproofing-myths`, lastModified: new Date('2026-04-09'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/basement-waterproofing-cost-atlanta`, lastModified: new Date('2026-01-29'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/interior-vs-exterior-basement-waterproofing`, lastModified: new Date('2026-02-10'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/how-to-choose-waterproofing-contractor-atlanta`, lastModified: new Date('2026-02-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/signs-you-need-basement-waterproofing`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/basement-waterproofing-vs-damp-proofing`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/signs-your-home-needs-foundation-repair`, lastModified: new Date('2026-04-12'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-repair-methods-guide`, lastModified: new Date('2026-04-15'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-problems-buying-home-atlanta`, lastModified: new Date('2026-04-18'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/can-you-live-in-house-during-foundation-repair`, lastModified: new Date('2026-04-21'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/bowing-basement-walls-atlanta`, lastModified: new Date('2026-03-15'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/does-foundation-repair-increase-home-value`, lastModified: new Date('2026-03-15'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/atlanta-summer-heat-foundation-damage`, lastModified: new Date('2026-04-02'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-repair-financing-atlanta`, lastModified: new Date('2026-04-07'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/what-happens-during-foundation-inspection`, lastModified: new Date('2026-04-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/helical-piers-vs-push-piers`, lastModified: new Date('2026-04-12'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-repair-cost-atlanta`, lastModified: new Date('2026-02-11'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-crack-types-atlanta`, lastModified: new Date('2026-02-06'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/signs-foundation-settling-vs-structural-damage`, lastModified: new Date('2026-01-31'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/why-atlanta-homes-have-foundation-problems`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/foundation-maintenance-seasonal-checklist`, lastModified: new Date('2026-01-25'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/french-drain-cost-atlanta`, lastModified: new Date('2026-03-03'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/yard-drainage-problems-foundation-damage`, lastModified: new Date('2026-03-03'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/french-drain-vs-sump-pump`, lastModified: new Date('2026-01-27'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/sump-pump-maintenance-guide`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/retaining-wall-repair-cost-atlanta`, lastModified: new Date('2026-03-03'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/concrete-repair-cost-atlanta`, lastModified: new Date('2026-02-18'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/concrete-leveling-vs-replacement-atlanta`, lastModified: new Date('2026-02-17'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/signs-concrete-needs-repair`, lastModified: new Date('2026-02-15'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/crawl-space-repair-cost-atlanta`, lastModified: new Date('2026-02-11'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/crawl-space-encapsulation-worth-it`, lastModified: new Date('2026-04-02'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/crawl-space-encapsulation-vs-waterproofing`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/crawl-space-mold-signs`, lastModified: new Date('2026-01-26'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/crawl-space-vapor-barrier-guide`, lastModified: new Date('2026-12-08'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/blog/what-to-check-after-storm-atlanta`, lastModified: new Date('2026-01-28'), changeFrequency: 'monthly', priority: 0.7 },

    // =============================================
    // BLOG POSTS - Auto-generated from blog-farm
    // =============================================
    ...generatedBlogPosts,
  ]
}