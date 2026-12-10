import Link from 'next/link'
import Image from 'next/image'
import BRAND_LOGOS from './brandLogos'

const PHONE = '770-895-2039'
const EMAIL = 'k.lopez@waterhelpme.com'
const FOOTER_BG = '#0f1638'

const services = [
  { name: 'Basement Waterproofing', href: '/basement-waterproofing' },
  { name: 'Crawl Space Encapsulation', href: '/crawl-space-encapsulation' },
  { name: 'Crawl Space Repair', href: '/crawl-space-repair' },
  { name: 'Crawl Space Waterproofing', href: '/crawl-space-waterproofing' },
  { name: 'Concrete Repair', href: '/concrete-repair' },
  { name: 'Drainage', href: '/drainage' },
  { name: 'Foundation Repair', href: '/foundation-repair' },
]

const areas = [
  { name: 'Lawrenceville', href: '/service-area/lawrenceville' },
  { name: 'Marietta', href: '/service-area/marietta' },
  { name: 'Roswell', href: '/service-area/roswell' },
  { name: 'Alpharetta', href: '/service-area/alpharetta' },
  { name: 'Decatur', href: '/service-area/decatur' },
  { name: 'Sandy Springs', href: '/service-area/sandy-springs' },
  { name: 'Stone Mountain', href: '/service-area/stone-mountain' },
]

const company = [
  { name: 'About Us', href: '/about' },
  { name: 'Our Work', href: '/portfolio' },
  { name: 'Blog', href: '/blog' },
  { name: 'Financing', href: '/#financing' },
  { name: 'Contact', href: '/contact' },
  { name: 'Privacy Policy', href: '/privacy-policy' },
]

// Where RSA is listed. Add the Instagram URL here once it is confirmed; an
// entry with no url is not shown.
const profiles = [
  { name: 'Facebook', url: 'https://www.facebook.com/myreliablesol', logo: 'facebook' },
  { name: 'Instagram', url: null, logo: 'instagram' },
  { name: 'Yelp', url: 'https://www.yelp.com/biz/reliable-solutions-atlanta-lawrenceville', logo: 'yelp' },
  { name: 'Nextdoor', url: 'https://nextdoor.com/page/reliable-solutions-atlanta-llc-lawrenceville-ga/', logo: 'nextdoor' },
  { name: 'HomeAdvisor', url: 'https://www.homeadvisor.com/rated.ReliableSolutions.97608217.html', logo: 'homeadvisor' },
  { name: 'BBB A+', url: 'https://www.bbb.org/us/ga/lawrenceville/profile/basement-waterproofing/reliable-solutions-atlanta-llc-0443-28134092', logo: 'bbb' },
  { name: 'ContractorsRanked', url: 'https://www.contractorsranked.com/contractor/lawrenceville-ga/reliable-solutions-atlanta-llc', logo: 'contractorsranked' },
].filter(p => p.url)

// These brands ship their logo as a full app-style tile, so it fills the box.
const TILE_LOGOS = new Set(['nextdoor', 'contractorsranked'])

// Balanced rows: 3 across when the count divides by 3, otherwise 2 across
// with an odd last pill spanning the full row.
// On large screens the card is half width, so it drops back to 2 across.
const PROFILE_COLS = profiles.length % 3 === 0 ? 'sm:grid-cols-3 lg:grid-cols-2' : 'sm:grid-cols-2'
const lastSpans = i => profiles.length % 2 === 1 && i === profiles.length - 1 && profiles.length % 3 !== 0

// ContractorsRanked only publishes a free listing while this badge is on the
// site, and it adds the "Partnered" points to RSA's score. Keep it linked.
const CR_BADGE = {
  href: 'https://www.contractorsranked.com/foundation-repair/lawrenceville-ga',
  src: 'https://www.contractorsranked.com/badges/contractors-ranked-listed-dark.svg',
}

const GOOGLE_READ = 'https://www.google.com/search?q=(770)+895-2039#lrd=0x88f5bde216fbfbdf:0x8d3c5e27cda0c48b,1'
const GOOGLE_WRITE = 'https://g.page/r/CYvEoM0nXjyNEBM/review'

const Stars = ({ className = 'w-4 h-4' }) => (
  <span className="inline-flex gap-0.5">
    {[0, 1, 2, 3, 4].map(i => (
      <svg key={i} className={className + ' text-yellow-400'} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
    ))}
  </span>
)

const GoogleG = () => (
  <svg className="w-7 h-7 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
)

function Heading({ children }) {
  return <h4 className="text-white font-semibold text-[15px] mb-4">{children}</h4>
}

export default function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer style={{ backgroundColor: FOOTER_BG }} className="text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-8">
        {/* Reviews + profiles band */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-12">
          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center flex-shrink-0"><GoogleG /></div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold leading-none">5.0</span>
                  <Stars />
                </div>
                <p className="text-sm text-white/70 mt-1">Rated 5 stars by Metro Atlanta homeowners on Google</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:w-auto flex-shrink-0">
              <a href={GOOGLE_READ} target="_blank" rel="noopener noreferrer" className="px-4 py-2.5 rounded-lg text-sm font-semibold text-center bg-white/10 hover:bg-white/20 transition-colors whitespace-nowrap">Read Reviews</a>
              <a href={GOOGLE_WRITE} target="_blank" rel="noopener noreferrer" className="px-4 py-2.5 rounded-lg text-sm font-bold text-center bg-white text-[#273373] hover:bg-[#84d2f2] transition-colors whitespace-nowrap">Leave A Review</a>
            </div>
          </div>
          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-5">
            <p className="text-sm font-semibold mb-3">Find Us On</p>
            <div className={'grid grid-cols-2 gap-2 ' + PROFILE_COLS}>
              {profiles.map((p, i) => (
                <a key={p.name} href={p.url} target="_blank" rel="noopener noreferrer" className={'flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl bg-white/[0.08] border border-white/10 hover:bg-white/[0.16] transition-colors text-sm font-semibold min-w-0' + (lastSpans(i) ? ' col-span-2' : '')}>
                  <span className="w-8 h-8 rounded-lg bg-white flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={BRAND_LOGOS[p.logo]} alt="" width="32" height="32" className={TILE_LOGOS.has(p.logo) ? 'w-8 h-8' : 'w-[22px] h-[22px]'} loading="lazy" />
                  </span>
                  {/* Long one-word names may break onto a second line on phones instead of being cut off */}
                  <span className="leading-tight whitespace-normal break-words min-w-0">{p.name === 'ContractorsRanked' ? <>Contractors<wbr />Ranked</> : p.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Main columns */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-10">
          <div className="col-span-2 lg:col-span-4">
            <Link href="/" className="inline-flex bg-white rounded-xl px-3 py-2 mb-4">
              <Image src="/images/logo.png" alt="Reliable Solutions Atlanta" width={180} height={72} className="h-12 w-auto" />
            </Link>
            <p className="text-sm text-white/70 leading-relaxed max-w-sm [text-wrap:pretty]">Family owned waterproofing and foundation repair for Metro Atlanta homes, with over 20 years of hands-on experience.</p>
            <ul className="mt-5 space-y-2.5 text-sm">
              <li>
                <a href={`tel:${PHONE}`} data-track="Footer - Phone Number" className="inline-flex items-center gap-2.5 font-semibold hover:text-[#84d2f2] transition-colors">
                  <span className="w-8 h-8 rounded-lg bg-[#2692cc]/20 text-[#84d2f2] flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg></span>
                  {PHONE}
                </a>
              </li>
              <li>
                <a href={`mailto:${EMAIL}`} className="inline-flex items-center gap-2.5 text-white/80 hover:text-[#84d2f2] transition-colors break-all">
                  <span className="w-8 h-8 rounded-lg bg-[#2692cc]/20 text-[#84d2f2] flex items-center justify-center flex-shrink-0"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg></span>
                  {EMAIL}
                </a>
              </li>
              <li className="inline-flex items-center gap-2.5 text-white/80">
                <span className="w-8 h-8 rounded-lg bg-[#2692cc]/20 text-[#84d2f2] flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg></span>
                Lawrenceville, GA 30043
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-green-500/15 text-green-400 flex items-center justify-center"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></span>
                <span className="text-white/80">Open 24/7 for water emergencies</span>
              </li>
            </ul>
            <Link href="/contact" data-open-estimate data-track="Footer - Free Estimate" className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-bold bg-[#2692cc] hover:bg-[#84d2f2] hover:text-[#273373] transition-colors">
              Get A Free Estimate
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
            </Link>
            <a href={CR_BADGE.href} target="_blank" rel="noopener" className="mt-5 block w-[180px] opacity-90 hover:opacity-100 transition-opacity">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={CR_BADGE.src} alt="Listed on ContractorsRanked" width="240" height="80" loading="lazy" style={{ border: 0, maxWidth: '100%', height: 'auto' }} />
            </a>
          </div>

          <div className="col-span-1 lg:col-span-3">
            <Heading>Services</Heading>
            <ul className="space-y-2.5">
              {services.map(s => (
                <li key={s.href}><Link href={s.href} className="text-sm text-white/70 hover:text-white transition-colors">{s.name}</Link></li>
              ))}
              <li><Link href="/our-services" className="text-sm font-semibold text-[#84d2f2] hover:text-white transition-colors">All Services</Link></li>
            </ul>
          </div>

          <div className="col-span-1 lg:col-span-2">
            <Heading>Company</Heading>
            <ul className="space-y-2.5">
              {company.map(c => (
                <li key={c.href}><Link href={c.href} className="text-sm text-white/70 hover:text-white transition-colors">{c.name}</Link></li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-3">
            <Heading>Service Areas</Heading>
            <div className="grid grid-cols-2 gap-2">
              {areas.map(a => (
                <Link key={a.href} href={a.href} className="px-3 py-2 rounded-lg bg-white/[0.06] border border-white/10 text-sm text-white/80 hover:bg-white/[0.14] hover:text-white transition-colors truncate">{a.name}</Link>
              ))}
              <Link href="/service-area" className="px-3 py-2 rounded-lg bg-[#2692cc]/20 border border-[#2692cc]/30 text-sm font-semibold text-[#84d2f2] hover:bg-[#2692cc]/30 transition-colors">All Areas</Link>
            </div>
            <p className="text-xs text-white/50 mt-3 [text-wrap:pretty]">Serving Gwinnett, Cobb, Fulton and DeKalb counties.</p>
          </div>
        </div>

        <div className="border-t border-white/10 mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/50">
          <p>© {year} Reliable Solutions Atlanta LLC. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <a href={`tel:${PHONE}`} data-track="Footer - Bottom Phone Number" className="hover:text-white transition-colors">{PHONE}</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
