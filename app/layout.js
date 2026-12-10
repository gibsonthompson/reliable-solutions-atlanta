import './globals.css'
import SiteConversion from './components/SiteConversion'
import SiteTracker from './components/SiteTracker'

export const metadata = {
  metadataBase: new URL('https://www.waterhelpme.com'),
  title: {
    default: 'Reliable Solutions Atlanta | Waterproofing & Foundation Repair',
    template: '%s | Reliable Solutions Atlanta',
  },
  description: 'Family owned, 20+ years experience. 5-star rated on Google. We fix wet basements, crawl spaces, drainage, and foundation problems across Metro Atlanta (permanently). Free same-week inspections. Call 770-895-2039.',
  keywords: ['waterproofing Atlanta', 'foundation repair Atlanta', 'basement waterproofing Atlanta', 'crawl space repair Atlanta', 'crawl space encapsulation Georgia', 'drainage solutions Atlanta', 'French drain installation', 'foundation repair Lawrenceville GA'],
  authors: [{ name: 'Reliable Solutions Atlanta' }],
  creator: 'Reliable Solutions Atlanta',
  publisher: 'Reliable Solutions Atlanta',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Reliable Solutions Atlanta',
    title: 'Reliable Solutions Atlanta | Waterproofing & Foundation Repair',
    description: 'Family owned, 20+ years experience. 5-star rated on Google. We fix wet basements, crawl spaces, drainage, and foundation problems across Metro Atlanta (permanently). Free same-week inspections.',
    images: [
      {
        url: '/images/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Reliable Solutions Atlanta - Waterproofing & Foundation Repair',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Reliable Solutions Atlanta | Waterproofing & Foundation Repair',
    description: 'Family owned, 20+ years experience. 5-star rated on Google. Basement waterproofing, crawl space, drainage, and foundation repair across Metro Atlanta. Free estimates. 770-895-2039',
    images: ['/images/og-image.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // No site-wide canonical here: each page declares its own. A canonical set
  // at this level leaks onto every page that forgets one and tells Google
  // that page is a copy of the homepage.
}

export default function RootLayout({ children }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    '@id': 'https://www.waterhelpme.com/#business',
    name: 'Reliable Solutions Atlanta',
    image: 'https://www.waterhelpme.com/images/og-image.jpg',
    logo: 'https://www.waterhelpme.com/images/logo.png',
    url: 'https://www.waterhelpme.com',
    telephone: '+1-770-895-2039',
    email: 'k.lopez@waterhelpme.com',
    description: 'Family-owned basement waterproofing, foundation repair, crawl space, drainage and concrete repair company serving Metro Atlanta. Founded in 2015 with over 20 years of hands-on experience. Free inspections, answering calls 24/7.',
    foundingDate: '2015',
    // Service-area business run from a home, so the street is not published
    // (matches the hidden address on Nextdoor and Google's guidance).
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Lawrenceville',
      addressRegion: 'GA',
      postalCode: '30043',
      addressCountry: 'US',
    },
    areaServed: [
      { '@type': 'City', name: 'Atlanta' },
      { '@type': 'City', name: 'Lawrenceville' },
      { '@type': 'City', name: 'Stone Mountain' },
      { '@type': 'City', name: 'Tucker' },
      { '@type': 'City', name: 'Brookhaven' },
      { '@type': 'City', name: 'Lilburn' },
      { '@type': 'City', name: 'Decatur' },
      { '@type': 'City', name: 'Marietta' },
      { '@type': 'City', name: 'Roswell' },
      { '@type': 'City', name: 'Sandy Springs' },
      { '@type': 'City', name: 'Dunwoody' },
      { '@type': 'City', name: 'Alpharetta' },
      { '@type': 'City', name: 'Johns Creek' },
    ],
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
    priceRange: '$$',
    paymentAccepted: ['Cash', 'Credit Card', 'Financing'],
    currenciesAccepted: 'USD',
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+1-770-895-2039',
      contactType: 'customer service',
      areaServed: 'US-GA',
      hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' },
    },
    knowsAbout: ['Basement waterproofing', 'Foundation repair', 'Crawl space encapsulation', 'Crawl space repair', 'French drains', 'Yard drainage', 'Sump pumps', 'Concrete repair', 'Mold remediation'],
    sameAs: [
      'https://www.facebook.com/myreliablesol',
      'https://nextdoor.com/page/reliable-solutions-atlanta-llc-lawrenceville-ga/',
      'https://www.yelp.com/biz/reliable-solutions-atlanta-lawrenceville',
      'https://www.homeadvisor.com/rated.ReliableSolutions.97608217.html',
      'https://www.bbb.org/us/ga/lawrenceville/profile/basement-waterproofing/reliable-solutions-atlanta-llc-0443-28134092',
      'https://www.contractorsranked.com/contractor/lawrenceville-ga/reliable-solutions-atlanta-llc',
    ],
    founder: { '@type': 'Person', name: 'Alex Lopez' },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Waterproofing & Foundation Services',
      itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Basement Waterproofing' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Foundation Repair' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Crawl Space Encapsulation' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Crawl Space Repair' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Crawl Space Waterproofing' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Concrete Repair' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Drainage Solutions' } },
      ],
    },
  }

  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/images/icon-192.png" />
        <link rel="apple-touch-icon" sizes="512x512" href="/images/icon-512.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Meta Pixel */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '968585299246542');
              fbq('track', 'PageView');
            `,
          }}
        />
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            src="https://www.facebook.com/tr?id=968585299246542&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
      </head>
      <body>
        {children}
        <SiteConversion />
        <SiteTracker />
      </body>
    </html>
  )
}