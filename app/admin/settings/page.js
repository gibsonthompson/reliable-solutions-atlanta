'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { useAdminAuth } from '../layout'

export default function SettingsPage() {
  const { hasPermission } = useAdminAuth()
  const [notifStats, setNotifStats] = useState({ total: 0, enabled: 0 })

  useEffect(() => { fetchNotifStats() }, [])
  const fetchNotifStats = async () => {
    try {
      const r = await fetch('/api/admin/notification-recipients')
      const d = await r.json()
      const list = d.recipients || []
      setNotifStats({ total: list.length, enabled: list.filter(x => x.enabled).length })
    } catch (e) {}
  }

  if (!hasPermission('users')) return <div className="px-4 py-16 text-center"><p className="text-gray-400 font-medium">You don{"'"}t have permission to access settings</p></div>

  const cards = [
    {
      href: '/admin/settings/notifications',
      label: 'Notifications',
      desc: 'Manage who receives SMS alerts for new leads and bookings',
      meta: notifStats.total > 0 ? `${notifStats.enabled} active of ${notifStats.total}` : 'No recipients yet',
      tone: 'bg-blue-50 text-blue-600',
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />,
    },
    {
      href: '/admin/reviews',
      label: 'Review Text',
      desc: 'Edit the Google review message and link your customers get',
      meta: 'Open review settings',
      tone: 'bg-amber-50 text-amber-600',
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11.48 3.5a.56.56 0 011.04 0l2.12 5.11a.56.56 0 00.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.48-.35l2.12-5.11z" />,
    },
    {
      href: '/admin/users',
      label: 'Team And Access',
      desc: 'Add crew, set pay rates and choose what each person can see',
      meta: 'Manage users',
      tone: 'bg-violet-50 text-violet-600',
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />,
    },
    {
      href: '/admin/analytics',
      label: 'Website Tracking',
      desc: 'Calls, estimate requests and traffic from waterhelpme.com',
      meta: 'Open Site Analytics',
      tone: 'bg-emerald-50 text-emerald-600',
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3v18h18M7 15l4-4 3 3 5-6" />,
    },
  ]

  return (
    <div className="px-4 py-5 sm:py-8">
      <div className="mb-5 animate-[fadeUp_0.3s_ease-out]">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Settings</h2>
        <p className="text-gray-400 text-sm mt-0.5">Alerts, review text, team access and website tracking</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-[fadeUp_0.4s_ease-out]">
        {cards.map(card => (
          <Link key={card.href} href={card.href}
            className="group bg-white rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border border-gray-100 hover:border-[#115997]/20 active:scale-[0.99]">
            <div className="flex items-start gap-3">
              <div className={'w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ' + card.tone}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">{card.icon}</svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-gray-900 text-sm">{card.label}</p>
                  <svg className="w-4 h-4 text-gray-300 group-hover:text-[#115997] group-hover:translate-x-0.5 transition-all flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </div>
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed [text-wrap:pretty]">{card.desc}</p>
                {card.meta && <p className="text-[11px] text-[#115997] font-medium mt-2">{card.meta}</p>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}