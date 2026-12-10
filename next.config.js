const { RETIRED_REDIRECTS } = require('./lib/retiredBlogPosts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // AVIF first: about 20 to 30 percent smaller than WebP for the same photo.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lirp.cdn-website.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // Private areas answer with noindex in the response itself, which search
  // engines honor even before they read the page.
  async headers() {
    return [
      { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/time', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/time/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    ]
  },
  async redirects() {
    return [
      {
        source: '/index.html',
        destination: '/',
        permanent: true,
      },
      // Concrete repair used to live at a misspelled address. Keep old links,
      // bookmarks and search results working with permanent redirects.
      { source: '/cocnrete-repair', destination: '/concrete-repair', permanent: true },
      { source: '/cocnrete-repair/:path*', destination: '/concrete-repair/:path*', permanent: true },
      // Retired blog posts: send each to the closest strong post (301).
      ...Object.entries(RETIRED_REDIRECTS).map(([from, to]) => ({
        source: `/blog/${from}`,
        destination: `/blog/${to}`,
        statusCode: 301,
      })),
    ]
  },
}
module.exports = nextConfig
