import Header from '../components/Header'
import Footer from '../components/Footer'
import Image from 'next/image'

export const metadata = {
  title: 'Our Waterproofing & Repair Work',
  description: 'See completed waterproofing and foundation repair projects by Reliable Solutions Atlanta. Basement waterproofing, crawl space encapsulation, drainage, and more.',
  alternates: { canonical: 'https://www.waterhelpme.com/portfolio' },
}

export default function PortfolioPage() {
  // Portfolio images - actual project photos
  const portfolioImages = [
    { src: '/images/portfolio/foundation-repair-crew-working-atlanta.png', alt: 'Foundation repair crew working in Atlanta' },
    { src: '/images/portfolio/stone-porch-steps-completed.png', alt: 'Completed stone porch steps' },
    { src: '/images/portfolio/foundation-repair-in-progress.png', alt: 'Foundation repair in progress' },
    { src: '/images/portfolio/french-drain-pipe-installation.png', alt: 'French drain pipe installation' },
    { src: '/images/portfolio/reliable-solutions-atlanta-truck.png', alt: 'Reliable Solutions Atlanta truck on job site' },
    { src: '/images/portfolio/downspout-drainage-completed.png', alt: 'Completed downspout drainage installation' },
    { src: '/images/portfolio/concrete-patio-crew-working.png', alt: 'Crew working on concrete patio' },
    { src: '/images/portfolio/concrete-pad-finishing.png', alt: 'Finishing concrete pad' },
    { src: '/images/portfolio/crawl-space-mold-remediation.png', alt: 'Crawl space mold remediation' },
    { src: '/images/portfolio/exterior-waterproofing-membrane.png', alt: 'Exterior waterproofing membrane installation' },
    { src: '/images/portfolio/drainage-crew-excavator.png', alt: 'Drainage crew with excavator' },
    { src: '/images/portfolio/crew-gravel-drainage-install.png', alt: 'Crew installing gravel drainage' },
    { src: '/images/portfolio/basement-waterproofing-interior.png', alt: 'Interior basement waterproofing' },
    { src: '/images/portfolio/french-drain-crew-digging.png', alt: 'Crew digging French drain' },
    { src: '/images/portfolio/drainage-gravel-install-brick-home.png', alt: 'Drainage gravel installation at brick home' },
    { src: '/images/portfolio/foundation-excavation-crew.png', alt: 'Foundation excavation crew' },
    { src: '/images/portfolio/french-drain-luxury-home.png', alt: 'French drain installation at luxury home' },
    { src: '/images/portfolio/crawl-space-encapsulation-vapor-barrier.png', alt: 'Crawl space encapsulation vapor barrier' },
  ]

  // Each photo links to the service it shows, so the gallery also helps
  // visitors (and search engines) reach the right service page.
  const serviceFor = (src) =>
    /crawl-space-encapsulation|vapor/.test(src) ? ['/crawl-space-encapsulation', 'Crawl Space Encapsulation']
      : /crawl-space/.test(src) ? ['/crawl-space-repair', 'Crawl Space Repair']
      : /french-drain|drainage|downspout/.test(src) ? ['/drainage', 'Drainage']
      : /waterproofing/.test(src) ? ['/basement-waterproofing', 'Basement Waterproofing']
      : /concrete|porch|steps/.test(src) ? ['/concrete-repair', 'Concrete Repair']
      : /foundation/.test(src) ? ['/foundation-repair', 'Foundation Repair']
      : ['/our-services', 'Our Services']

  return (
    <div className="min-h-screen bg-white">
      <Header activePage="portfolio" />

      {/* Portfolio Header */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#273373] font-display [text-wrap:balance]">
              Our Work Across Metro Atlanta
            </h1>
            <div className="w-24 h-1 bg-[#115997] mx-auto mt-4 rounded-full"></div>
            <p className="text-gray-600 max-w-3xl mx-auto mt-6 text-lg leading-relaxed [text-wrap:pretty]">
              Real photos from our own crew on real jobs: basement waterproofing, foundation repair, crawl space encapsulation, French drains and yard drainage, and concrete repair for homeowners across Metro Atlanta. Tap any photo to see how that service works.
            </p>
          </div>

          {/* Portfolio Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {portfolioImages.map((image, index) => {
              const [href, label] = serviceFor(image.src)
              return (
                <a
                  key={image.src}
                  href={href}
                  className="relative aspect-[4/3] rounded-xl overflow-hidden shadow-lg group block"
                >
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    quality={70}
                    priority={index < 2}
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 pt-10">
                    <p className="text-white font-semibold text-sm leading-snug">{image.alt}</p>
                    <p className="text-[#84d2f2] text-xs font-semibold mt-0.5">{label}</p>
                  </div>
                </a>
              )
            })}
          </div>
        </div>
      </section>

      {/* Quick & Reliable CTA */}
      <section className="py-12 bg-[#115997]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-white font-display italic">
                Quick & Reliable
              </h2>
              <p className="text-white/80 mt-1">Calls and texts answered 24/7</p>
            </div>
            <a 
              href="tel:770-895-2039"
              className="inline-flex items-center gap-3 px-8 py-4 bg-[#84d2f2] text-[#273373] rounded-lg font-semibold hover:bg-white transition-all duration-200"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              Call us 770-895-2039
            </a>
          </div>
        </div>
      </section>


      <Footer />
    </div>
  )
}