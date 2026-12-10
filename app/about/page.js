import Header from '../components/Header'
import Footer from '../components/Footer'
import Image from 'next/image'
import Link from 'next/link'

export const metadata = {
  title: 'About Our Family Business',
  description: 'Reliable Solutions Atlanta is a family owned waterproofing and foundation repair company with 20+ years experience. Serving Metro Atlanta since 2015. 770-895-2039',
  alternates: { canonical: 'https://www.waterhelpme.com/about' },
}

export default function AboutPage() {
  const features = [
    {
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z" />
        </svg>
      ),
      title: 'Experienced Team',
      description: "For many years, we've been in the crawl space Industry."
    },
    {
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
        </svg>
      ),
      title: 'Crawl Space Experts',
      description: 'Together with you, we create the plan that considers all of your needs.'
    },
    {
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
      ),
      title: 'Licensed & Insured',
      description: 'We meet the highest local and regional standards, and use only certified products.'
    },
    {
      icon: (
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      title: 'Competitive Prices',
      description: "You'll receive the highest quality products and services, at the very best prices."
    }
  ]

  return (
    <div className="min-h-screen bg-white">
      <Header activePage="about" />

      {/* Discover Our Story Header */}
      <section className="py-16 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#273373] font-display mb-4">
              About Reliable Solutions Atlanta
            </h1>
            <div className="w-64 h-1.5 bg-gradient-to-r from-[#115997] to-[#84d2f2] mx-auto rounded-full"></div>
          </div>

          {/* Crawl Space Experts Section */}
          <div className="grid lg:grid-cols-2 gap-12 items-center mb-20">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-[#273373] mb-6 font-display">
                Crawl Space Experts
              </h2>
              <p className="text-gray-700 text-lg leading-relaxed">
                Reliable Solutions Atlanta is family owned and operated business, with over 20 years of experience in waterproofing and foundation repair. Founded in 2015, with many years of knowledge and experience as technicians, we wanted to bring to Metro Atlanta a reliable company that thrives on expert level repairs and customer satisfaction, offering an extensive warranty program unmatched in our industry.
              </p>
            </div>
            <div className="relative h-[400px] rounded-2xl overflow-hidden shadow-2xl">
              <Image
                src="/images/reliable-solutions-atlanta-fleet.png"
                sizes="(min-width: 1024px) 50vw, 100vw"
                alt="Reliable Solutions Atlanta service vehicles"
                fill
                className="object-cover"
              />
            </div>
          </div>

          {/* Call Us Section */}
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="grid grid-cols-2 gap-4 order-2 lg:order-1">
              <div className="relative h-[300px] rounded-xl overflow-hidden shadow-lg">
                <Image
                  src="/images/portfolio/crawl-space-encapsulation-vapor-barrier.png"
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  alt="Crawl space encapsulation with vapor barrier installation"
                  fill
                  className="object-cover"
                />
              </div>
              <div className="relative h-[300px] rounded-xl overflow-hidden shadow-lg">
                <Image
                  src="/images/portfolio/crawl-space-mold-remediation.png"
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  alt="Crawl space mold remediation work"
                  fill
                  className="object-cover"
                />
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <h2 className="text-3xl md:text-4xl font-bold text-[#273373] mb-6 font-display">
                Call us for All Your Crawl Space Needs!
              </h2>
              <p className="text-gray-700 text-lg leading-relaxed mb-6">
                Reliable Solutions Atlanta is IICRC Certified in mold remediation and adhere to the laws and practices of mold removal and clean up. Each of our skilled technicians' are IICRC certified in water restoration, able to quickly identify causation, damage, and begin repair following IICRC guidelines for water restoration repairs delivering timely, detailed restorations of your property.
              </p>
              <p className="text-gray-700 text-lg leading-relaxed mb-8">
                Please contact us for any questions or requests for waterproofing or water damage needs, we guarantee an immediate response and restoration as time is vital when encountering water damage.
              </p>
              <Link 
                href="/contact"
                className="inline-flex items-center gap-2 px-8 py-4 border-2 border-[#115997] text-[#115997] rounded-lg font-semibold hover:bg-[#115997] hover:text-white transition-all duration-200"
              >
                Book a service
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-16 md:py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-[#273373] font-display mb-4">
              Why Choose Us
            </h2>
            <div className="w-24 h-1 bg-[#115997] mx-auto rounded-full"></div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center">
                <div className="w-20 h-20 rounded-full border-2 border-[#115997] flex items-center justify-center mx-auto mb-4 text-[#115997]">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-[#273373] mb-3">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Company Facts: plain, checkable facts that people and AI search tools quote */}
      <section className="py-14 md:py-20 bg-[#F5F8FC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-[#273373] font-display text-center mb-3 [text-wrap:balance]">Reliable Solutions Atlanta At A Glance</h2>
          <p className="text-gray-600 text-center max-w-2xl mx-auto mb-10 [text-wrap:pretty]">The basics about who we are, what we do and where we work.</p>
          <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Company', 'Reliable Solutions Atlanta LLC, family owned and operated'],
              ['Founded', '2015, with over 20 years of hands-on experience'],
              ['Owner', 'Alex Lopez'],
              ['Based In', 'Lawrenceville, GA (Gwinnett County)'],
              ['Phone', '770-895-2039, calls and texts answered 24/7'],
              ['Email', 'k.lopez@waterhelpme.com'],
              ['Credentials', 'BBB A+ accredited, IICRC certified, licensed and insured'],
              ['Estimates', 'Free inspections, financing available'],
            ].map(([k, v]) => (
              <div key={k} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                <dt className="text-xs font-bold uppercase tracking-wide text-[#115997]">{k}</dt>
                <dd className="text-gray-800 font-semibold mt-1.5 leading-snug">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="grid lg:grid-cols-2 gap-4 mt-4">
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-[#115997] mb-3">Services</p>
              <div className="flex flex-wrap gap-2">
                {[['Basement Waterproofing', '/basement-waterproofing'], ['Foundation Repair', '/foundation-repair'], ['Crawl Space Encapsulation', '/crawl-space-encapsulation'], ['Crawl Space Repair', '/crawl-space-repair'], ['Crawl Space Waterproofing', '/crawl-space-waterproofing'], ['Drainage And French Drains', '/drainage'], ['Concrete Repair', '/concrete-repair']].map(([n, h]) => (
                  <Link key={n} href={h} className="px-3 py-1.5 rounded-full bg-[#115997]/10 text-[#115997] text-sm font-semibold hover:bg-[#115997] hover:text-white transition-colors">{n}</Link>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-[#115997] mb-3">Areas We Serve</p>
              <div className="flex flex-wrap gap-2">
                {[['Lawrenceville', '/service-area/lawrenceville'], ['Marietta', '/service-area/marietta'], ['Roswell', '/service-area/roswell'], ['Alpharetta', '/service-area/alpharetta'], ['Decatur', '/service-area/decatur'], ['Sandy Springs', '/service-area/sandy-springs'], ['Stone Mountain', '/service-area/stone-mountain'], ['All Of Metro Atlanta', '/service-area']].map(([n, h]) => (
                  <Link key={n} href={h} className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-sm font-semibold hover:bg-emerald-600 hover:text-white transition-colors">{n}</Link>
                ))}
              </div>
              <p className="text-sm text-gray-600 mt-3">Gwinnett, Cobb, Fulton and DeKalb counties.</p>
            </div>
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