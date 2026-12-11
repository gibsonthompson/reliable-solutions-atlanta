'use client'

import { useState, useEffect, createContext, useContext } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'

const AuthContext = createContext({ isAuthenticated: false, user: null, hasPermission: () => false })
export const useAdminAuth = () => useContext(AuthContext)

// Browser tab titles for the admin: "<Page> | RSA Admin". The admin pages are
// client components (no metadata export), so the title is set here from the
// path. Most specific path first.
const ADMIN_TITLES = [
  ['/admin/contacts/blocked', 'Blocked Requests'],
  ['/admin/contacts/', 'Contact'],
  ['/admin/contacts', 'Contacts'],
  ['/admin/prospects/', 'Contact'],
  ['/admin/prospects', 'Contacts'],
  ['/admin/analytics', 'Site Analytics'],
  ['/admin/pipeline', 'Pipeline'],
  ['/admin/calendar', 'Calendar'],
  ['/admin/messaging', 'Inbox'],
  ['/admin/reviews', 'Reviews'],
  ['/admin/outreach', 'Outreach'],
  ['/admin/schedule', 'Schedule'],
  ['/admin/jobs/', 'Job'],
  ['/admin/jobs', 'Jobs'],
  ['/admin/timesheets', 'Timesheets'],
  ['/admin/expenses', 'Expenses'],
  ['/admin/templates', 'Templates'],
  ['/admin/photos', 'Photos'],
  ['/admin/users', 'Users'],
  ['/admin/settings', 'Settings'],
]
function adminTitle(pathname, signedIn) {
  if (!signedIn) return 'Sign In | RSA Admin'
  const hit = ADMIN_TITLES.find(([prefix]) => pathname.startsWith(prefix))
  return `${hit ? hit[1] : 'Dashboard'} | RSA Admin`
}

// Admin-only tags. React hoists these into <head>, so the public site no longer
// carries the admin app's install name and the panel stays out of search.
function AdminHeadTags() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <link rel="manifest" href="/manifest.json" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      <meta name="apple-mobile-web-app-title" content="RSA Admin" />
    </>
  )
}

export default function AdminLayout({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  // Tab title. Next.js can re-apply the site's default title after a page
  // change, so the admin title is re-asserted whenever the <title> changes.
  useEffect(() => {
    const want = adminTitle(pathname || '/admin', isAuthenticated)
    const apply = () => { if (document.title !== want) document.title = want }
    apply()
    const t1 = setTimeout(apply, 50)
    const t2 = setTimeout(apply, 400)
    const titleEl = document.querySelector('head > title')
    const obs = titleEl ? new MutationObserver(apply) : null
    if (obs) obs.observe(titleEl, { childList: true, characterData: true, subtree: true })
    return () => { clearTimeout(t1); clearTimeout(t2); if (obs) obs.disconnect() }
  }, [pathname, isAuthenticated])

  useEffect(() => {
    // Viewport - prevents pinch zoom in installed PWA mode (iOS respects this in standalone only)
    const meta = document.querySelector('meta[name="viewport"]')
    if (meta) meta.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover')
    else { const m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'; document.head.appendChild(m) }
    // Font
    if (!document.querySelector('link[href*="DM+Sans"]')) {
      const link = document.createElement('link'); link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800&display=swap'
      document.head.appendChild(link)
    }
  }, [])

  // Native PWA feel - kill bounce, block pinch zoom in Safari browser too
  useEffect(() => {
    const prevBodyOverscroll = document.body.style.overscrollBehavior
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior
    document.body.style.overscrollBehavior = 'none'
    document.documentElement.style.overscrollBehavior = 'none'

    // iOS Safari ignores user-scalable=no in browser mode.
    // CRITICAL: { passive: false } is REQUIRED for preventDefault() to work on touch/gesture events.
    // Without it the listeners are passive by default and preventDefault is a silent no-op.
    const preventGesture = (e) => e.preventDefault()
    const preventMultiTouch = (e) => { if (e.touches && e.touches.length > 1) e.preventDefault() }
    let lastTouchEnd = 0
    const preventDoubleTapZoom = (e) => {
      const now = Date.now()
      if (now - lastTouchEnd < 300) e.preventDefault()
      lastTouchEnd = now
    }

    const opts = { passive: false }
    document.addEventListener('gesturestart', preventGesture, opts)
    document.addEventListener('gesturechange', preventGesture, opts)
    document.addEventListener('gestureend', preventGesture, opts)
    document.addEventListener('touchstart', preventMultiTouch, opts)
    document.addEventListener('touchmove', preventMultiTouch, opts)
    document.addEventListener('touchend', preventDoubleTapZoom, opts)

    return () => {
      document.body.style.overscrollBehavior = prevBodyOverscroll
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll
      document.removeEventListener('gesturestart', preventGesture, opts)
      document.removeEventListener('gesturechange', preventGesture, opts)
      document.removeEventListener('gestureend', preventGesture, opts)
      document.removeEventListener('touchstart', preventMultiTouch, opts)
      document.removeEventListener('touchmove', preventMultiTouch, opts)
      document.removeEventListener('touchend', preventDoubleTapZoom, opts)
    }
  }, [])

  // Sign-in lives in a secure cookie the server checks on every API call. The
  // saved user only paints the screen fast; the server has the final say.
  useEffect(() => {
    let saved = null
    try { const raw = localStorage.getItem('rsa_admin_user'); if (raw) saved = JSON.parse(raw) } catch { localStorage.removeItem('rsa_admin_user') }
    if (!saved) { setChecking(false); return }
    setUser(saved); setIsAuthenticated(true)
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then(async r => {
        if (r.status === 401) { localStorage.removeItem('rsa_admin_user'); setUser(null); setIsAuthenticated(false); return }
        const d = await r.json().catch(() => ({}))
        if (d.user) { setUser(d.user); localStorage.setItem('rsa_admin_user', JSON.stringify(d.user)) }
      })
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  // If the session ends while the panel is open (expired or signed out
  // elsewhere), go back to the sign-in screen instead of showing broken pages.
  useEffect(() => {
    if (typeof window === 'undefined' || window.__rsaFetchWrapped) return
    window.__rsaFetchWrapped = true
    const original = window.fetch.bind(window)
    window.fetch = async (...args) => {
      const res = await original(...args)
      try {
        const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || ''
        if (res.status === 401 && /^\/?api\/|\/api\//.test(url) && !/\/api\/admin\/auth/.test(url)) {
          localStorage.removeItem('rsa_admin_user')
          window.dispatchEvent(new Event('rsa-signed-out'))
        }
      } catch {}
      return res
    }
    const onOut = () => { setUser(null); setIsAuthenticated(false) }
    window.addEventListener('rsa-signed-out', onOut)
    return () => window.removeEventListener('rsa-signed-out', onOut)
  }, [])

  useEffect(() => { setSidebarOpen(false) }, [pathname])

  const handleLogin = async (e) => {
    e.preventDefault(); setLoginError(''); setLoggingIn(true)
    try {
      const r = await fetch('/api/admin/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })
      const data = await r.json()
      if (!r.ok) { setLoginError(data.error || 'Login failed'); return }
      setUser(data.user); setIsAuthenticated(true); localStorage.setItem('rsa_admin_user', JSON.stringify(data.user))
    } catch (err) { setLoginError('Connection error') }
    finally { setLoggingIn(false) }
  }

  const handleLogout = () => { setIsAuthenticated(false); setUser(null); localStorage.removeItem('rsa_admin_user'); fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {}) }

  const hasPermission = (key) => { if (!user) return false; if (user.role === 'admin') return true; return user.permissions?.[key] === true }

  // Grouped navigation
  const navGroups = [
    { label: null, items: [
      { href: '/admin', label: 'Dashboard', perm: 'dashboard', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg> },
    ]},
    { label: 'CRM', items: [
      { href: '/admin/contacts', label: 'Contacts', perm: 'contacts', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
      { href: '/admin/calendar', label: 'Calendar', perm: 'calendar', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> },
      { href: '/admin/messaging', label: 'Inbox', perm: 'messaging', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z" /></svg> },
      { href: '/admin/reviews', label: 'Reviews', perm: 'messaging', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z" /></svg> },
    ]},
    { label: 'Operations', items: [
      { href: '/admin/schedule', label: 'Schedule', perm: 'timesheets', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg> },
      { href: '/admin/timesheets', label: 'Timesheets', perm: 'timesheets', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
      { href: '/admin/expenses', label: 'Expenses', perm: 'jobs', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg> },
    ]},
    { label: 'System', items: [
      { href: '/admin/analytics', label: 'Site Analytics', perm: 'dashboard', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3v18h18M7 15l4-4 3 3 5-6" /></svg> },
      { href: '/admin/photos', label: 'Photos', perm: 'photos', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
      { href: '/admin/users', label: 'Users', perm: 'users', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg> },
      { href: '/admin/settings', label: 'Settings', perm: 'users', icon: <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
    ]},
  ]

  // Filter by permissions
  const filteredGroups = navGroups.map(g => ({
    ...g,
    items: g.items.filter(item => hasPermission(item.perm))
  })).filter(g => g.items.length > 0)

  const isActive = (href) => href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)

  if (checking) return (
    <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <AdminHeadTags />
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" />
      </div>
    </div>
  )

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-4" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        <AdminHeadTags />
        <div className="bg-white rounded-2xl shadow-xl shadow-gray-200/50 p-6 sm:p-8 max-w-sm w-full border border-gray-100">
          <div className="text-center mb-8">
            <Image src="/images/logo.png" alt="Reliable Solutions Atlanta" width={200} height={62} className="h-12 w-auto mx-auto mb-4" />
            <p className="text-gray-400 text-sm">Sign in to continue</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-gray-500 font-semibold mb-1.5">Username</label>
              <input type="text" value={username} onChange={(e) => { setUsername(e.target.value); setLoginError('') }}
                placeholder="Username" autoFocus autoComplete="username" autoCapitalize="none" style={{ fontSize: '16px' }}
                className="w-full px-4 py-3 bg-[#F5F6F8] border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-300 focus:border-[#115997] focus:bg-white focus:ring-2 focus:ring-[#115997]/10 outline-none transition-all" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 font-semibold mb-1.5">Password</label>
              <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setLoginError('') }}
                placeholder="••••••••" autoComplete="current-password" style={{ fontSize: '16px' }}
                className="w-full px-4 py-3 bg-[#F5F6F8] border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-300 focus:border-[#115997] focus:bg-white focus:ring-2 focus:ring-[#115997]/10 outline-none transition-all" />
            </div>
            {loginError && <p className="text-red-500 text-sm text-center font-medium">{loginError}</p>}
            <button type="submit" disabled={loggingIn || !username || !password}
              className="w-full py-3.5 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a] transition-all disabled:opacity-40 shadow-sm shadow-[#115997]/20 active:scale-[0.98]">
              {loggingIn ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <p className="text-center text-gray-500 text-xs mt-5">Forgot your password? <a href="/time/reset-password?from=admin" className="font-semibold text-[#115997] hover:underline">Reset It Here</a></p>
          <Link href="/" className="block text-center text-gray-400 hover:text-[#115997] mt-3 text-sm transition-colors">← Back to website</Link>
        </div>
      </div>
    )
  }

  const SidebarContent = ({ mobile = false }) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center px-5 pt-5 pb-4 flex-shrink-0">
        <Image src="/images/logo.png" alt="Reliable Solutions Atlanta" width={200} height={62} className="h-12 w-auto" />
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-1">
        {filteredGroups.map((group, gi) => (
          <div key={gi} className={gi > 0 ? 'mt-3' : ''}>
            {group.label && (
              <p className="px-3 mb-1 text-[10px] font-bold text-gray-400">{group.label}</p>
            )}
            <div className="space-y-px">
              {group.items.map((item) => {
                const active = isActive(item.href)
                return (
                  <Link key={item.href} href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[12.5px] font-medium transition-all duration-150 group relative [&_svg]:w-4 [&_svg]:h-4 ${
                      active
                        ? 'bg-[#115997]/[0.07] text-[#115997]'
                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50/80'
                    }`}>
                    {active && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-[#115997] rounded-r-full" />}
                    <span className={`flex-shrink-0 transition-colors ${active ? 'text-[#115997]' : 'text-gray-400 group-hover:text-gray-500'}`}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="flex-shrink-0 border-t border-gray-100 px-3 py-2 space-y-0.5"
        style={{ paddingBottom: mobile ? 'max(0.75rem, env(safe-area-inset-bottom))' : undefined }}>
        <div className="flex items-center gap-2.5 px-3 py-1.5">
          <div className="w-8 h-8 rounded-lg bg-[#115997] flex items-center justify-center flex-shrink-0 shadow-sm shadow-[#115997]/20">
            <span className="text-white font-bold text-xs">{user?.name?.charAt(0)?.toUpperCase()}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-gray-800 truncate">{user?.name}</p>
            <p className="text-[10px] text-gray-400 capitalize">{user?.role}</p>
          </div>
        </div>
        <button onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[12.5px] text-gray-400 hover:text-red-500 [&_svg]:w-4 [&_svg]:h-4 hover:bg-red-50/80 transition-all w-full">
          <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, hasPermission }}>
      <AdminHeadTags />
      <div className="admin-root desktop-zoom min-h-screen bg-[#F5F6F8] flex" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        {/* Desktop Sidebar */}
        <aside className="admin-chrome hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-white border-r border-gray-200/80 w-[220px]">
          <SidebarContent />
        </aside>

        {/* Mobile Header */}
        <header className="admin-chrome lg:hidden fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-sm border-b border-gray-200/80"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarOpen(true)} className="text-gray-500 hover:text-gray-700 p-1 -ml-1">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <Image src="/images/logo.png" alt="RSA" width={120} height={38} className="h-7 w-auto" />
            </div>
            <div className="w-8 h-8 rounded-lg bg-[#115997] flex items-center justify-center shadow-sm shadow-[#115997]/20">
              <span className="text-white font-bold text-xs">{user?.name?.charAt(0)?.toUpperCase()}</span>
            </div>
          </div>
        </header>

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setSidebarOpen(false)}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <div className="admin-chrome absolute inset-y-0 left-0 w-[260px] bg-white shadow-2xl animate-[slideIn_0.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 z-10">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
              <SidebarContent mobile />
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="admin-main flex-1 lg:ml-[220px] min-h-screen overflow-x-hidden">
          <div className="max-w-[1400px] mx-auto">
            {children}
          </div>
        </main>
      </div>
      <style jsx global>{`
        @keyframes slideIn {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .admin-main { margin-top: calc(56px + env(safe-area-inset-top)); }
        @media (min-width: 1024px) {
          .admin-main { margin-top: 0; }
          .desktop-zoom { zoom: 0.9; }
        }
        html:has(.admin-root), html:has(.admin-root) body { background: #F5F6F8; }
        .admin-root {
          -webkit-tap-highlight-color: transparent;
          -webkit-text-size-adjust: 100%;
          touch-action: pan-x pan-y;
        }
        .admin-chrome,
        .admin-chrome * {
          -webkit-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
        }
        input, textarea, [contenteditable] {
          -webkit-user-select: text;
          user-select: text;
          -webkit-touch-callout: default;
        }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </AuthContext.Provider>
  )
}