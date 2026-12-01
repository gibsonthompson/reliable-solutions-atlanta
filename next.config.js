const { RETIRED_REDIRECTS } = require('./lib/retiredBlogPosts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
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
  async redirects() {
    return [
      {
        source: '/index.html',
        destination: '/',
        permanent: true,
      },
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
