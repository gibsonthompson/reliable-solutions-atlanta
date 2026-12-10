'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { openEstimate } from './SiteConversion'

const services = [
  { name: 'Basement Waterproofing', href: '/basement-waterproofing' },
  { name: 'Crawl Space Encapsulation', href: '/crawl-space-encapsulation' },
  { name: 'Crawl Space Repair', href: '/crawl-space-repair' },
  { name: 'Crawl Space Waterproofing', href: '/crawl-space-waterproofing' },
  { name: 'Concrete Repair', href: '/concrete-repair' },
  { name: 'Drainage', href: '/drainage' },
  { name: 'Foundation Repair', href: '/foundation-repair' },
]

export default function Header({ activePage }) {
  const [servicesDropdown, setServicesDropdown] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const dropdownRef = useRef(null)

  const isServicePage = services.some(s => s.href === '/' + activePage)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setServicesDropdown(false)
      }
    }
    if (servicesDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [servicesDropdown])

  const linkClass = (page) => {
    const isActive = activePage === page
    return 'font-medium hover:text-[#115997] transition-colors ' + (isActive ? 'text-[#115997] font-semibold' : 'text-gray-700')
  }

  const mobileLinkClass = (page) => {
    const isActive = activePage === page
    return 'block py-2 ' + (isActive ? 'text-[#115997] font-semibold' : 'text-gray-700')
  }

  return (
    <header className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-2">
          <Link href="/" className="flex items-center">
            <Image 
              src="/images/logo.png" 
              alt="Reliable Solutions Atlanta - Waterproofing & Foundation Repair" 
              width={280} 
              height={112}
              className="h-14 sm:h-20 md:h-24 w-auto"
              priority
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
            <Link href="/" className={linkClass('home')}>
              Home
            </Link>
            <Link href="/about" className={linkClass('about')}>
              About
            </Link>
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setServicesDropdown(!servicesDropdown)}
                className={'font-medium hover:text-[#115997] transition-colors flex items-center gap-1 ' + (isServicePage || activePage === 'our-services' ? 'text-[#115997] font-semibold' : 'text-gray-700')}
              >
                Services
                <svg className={'w-4 h-4 transition-transform ' + (servicesDropdown ? 'rotate-180' : '')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {servicesDropdown && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white shadow-xl rounded-lg border border-gray-100 py-2 z-50">
                  {services.map((service) => (
                    <Link 
                      key={service.href} 
                      href={service.href}
                      onClick={() => setServicesDropdown(false)}
                      className="block px-4 py-2.5 text-gray-700 hover:bg-[#84d2f2]/20 hover:text-[#115997] transition-colors"
                    >
                      {service.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <Link href="/portfolio" className={linkClass('portfolio')}>
              Portfolio
            </Link>
            <Link href="/blog" className={linkClass('blog')}>
              Blog
            </Link>
            <Link href="/service-area" className={linkClass('service-area')}>
              Service Area
            </Link>
            <Link href="/contact" className={linkClass('contact')}>
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {/* Phone: one-tap call right in the header */}
            <a
              href="tel:770-895-2039"
              data-track="Header - Call Now (Phone)"
              className="md:hidden flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#115997] text-white font-bold text-sm active:scale-[0.97] transition-transform"
              aria-label="Call 770-895-2039"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
              Call Now
            </a>
            <a
              href="tel:770-895-2039"
              data-track="Header - Phone Number (Desktop)"
              className="hidden md:flex items-center gap-2 px-4 py-2.5 border-2 border-[#115997] text-[#115997] rounded-lg font-semibold transition-all duration-200 hover:bg-[#115997] hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              770-895-2039
            </a>
            {activePage === 'contact' ? (
              <a href="#contact-form" className="hidden md:flex items-center px-4 py-2.5 rounded-lg font-bold text-white bg-[#115997] border-2 border-[#115997] hover:bg-[#273373] hover:border-[#273373] transition-colors">Free Estimate</a>
            ) : (
              <button data-track="Header - Free Estimate (Desktop)" onClick={() => openEstimate()} className="hidden md:flex items-center px-4 py-2.5 rounded-lg font-bold text-white bg-[#115997] border-2 border-[#115997] hover:bg-[#273373] hover:border-[#273373] transition-colors">Free Estimate</button>
            )}

          <button 
            className="lg:hidden p-2 text-gray-700"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
            </svg>
          </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden pb-4 border-t border-gray-100 mt-2 pt-4">
            <Link href="/" className={mobileLinkClass('home')}>Home</Link>
            <Link href="/about" className={mobileLinkClass('about')}>About</Link>
            <div className="py-2">
              <span className={'font-medium ' + (isServicePage || activePage === 'our-services' ? 'text-[#115997]' : 'text-gray-700')}>Services</span>
              <div className="ml-4 mt-2 space-y-1">
                {services.map((service) => (
                  <Link key={service.href} href={service.href} className="block py-1.5 text-gray-600 text-sm">{service.name}</Link>
                ))}
              </div>
            </div>
            <Link href="/portfolio" className={mobileLinkClass('portfolio')}>Portfolio</Link>
            <Link href="/blog" className={mobileLinkClass('blog')}>Blog</Link>
            <Link href="/service-area" className={mobileLinkClass('service-area')}>Service Area</Link>
            <Link href="/contact" className={mobileLinkClass('contact')}>Contact</Link>
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <a href="tel:770-895-2039" data-track="Phone Menu - Call Now" className="text-center py-3 bg-[#84d2f2]/30 border border-[#84d2f2] text-[#115997] rounded-lg font-bold">
                Call Now
              </a>
              <button onClick={() => { setMobileMenuOpen(false); if (activePage === 'contact') { document.getElementById('contact-form')?.scrollIntoView({ behavior: 'smooth' }) } else { openEstimate() } }} data-track="Phone Menu - Free Estimate" className="py-3 bg-[#115997] text-white rounded-lg font-bold">
                Free Estimate
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}