'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAdminAuth } from '../../layout'

// Old contact links (Reviews page, Inbox) point here. Finds that person's
// contact page and goes straight to it.
export default function ProspectRedirect() {
  const { user } = useAdminAuth()
  const { id } = useParams()
  const router = useRouter()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!user || !id) return
    fetch('/api/admin/estimates', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-user-id': user.id }, body: JSON.stringify({ action: 'resolve_prospect', prospect_id: id }) })
      .then(r => r.json().then(d => ({ ok: r.ok, d })))
      .then(({ ok, d }) => { if (ok && d.id) router.replace('/admin/contacts/' + d.id); else setError(d.error || 'Contact not found') })
      .catch(() => setError('Could not open this contact'))
  }, [user, id, router])
  if (error) return <div className="px-4 py-12 text-center"><p className="text-gray-400 mb-4">{error}</p><Link href="/admin/contacts" className="text-[#115997] font-semibold text-sm">Back To Contacts</Link></div>
  return <div className="flex items-center justify-center min-h-[50vh]"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
}
