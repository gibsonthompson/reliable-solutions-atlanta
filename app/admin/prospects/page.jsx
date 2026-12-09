'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Contacts and Estimates are one page now. Old links land on /admin/contacts.
export default function ProspectsRedirect() {
  const router = useRouter()
  useEffect(() => { router.replace('/admin/contacts?tab=all') }, [router])
  return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
}
