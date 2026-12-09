'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useAdminAuth } from '../../layout'
import { notify } from '../../../components/notify'

// Website form submissions the spam filter held back. Admins can move a real
// person back into Requests (texts the team like a normal new lead) or delete it.

function reasonLabel(reason) {
  if (!reason) return 'Filtered'
  if (reason === 'gould_st_bot') return 'Known Spam Bot (Gould St)'
  if (reason === 'gibberish_name') return 'Gibberish Name'
  if (reason === 'dotted_email' || reason === 'fragmented_email') return 'Fake-Looking Email'
  if (reason.startsWith('pitch_score_')) return 'Sales Pitch'
  if (reason === 'ai_solicitation') return 'Sales Pitch (AI Check)'
  if (reason === 'too_fast') return 'Bot (Sent Too Fast)'
  if (reason.startsWith('blocked_term') || reason.startsWith('spam_keyword') || reason === 'contains_link') return 'Old Filter'
  return reason
}

function matchLabel(m) {
  if (m === 'link') return 'has a link'
  if (m === 'business_email_with_pitch') return 'business email + pitch'
  return `"${m}"`
}

export default function BlockedSubmissionsPage() {
  const { user } = useAdminAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState({})
  const [busy, setBusy] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [notice, setNotice] = useState('')

  const headers = user ? { 'Content-Type': 'application/json', 'x-admin-user-id': user.id } : { 'Content-Type': 'application/json' }

  useEffect(() => { if (user) load() }, [user])

  const load = async () => {
    setLoading(true); setError('')
    try {
      const r = await fetch('/api/admin/blocked-submissions', { headers })
      const res = await r.json()
      if (!r.ok) { setError(res.error || 'Could not load blocked submissions'); return }
      setRows(res.data || [])
    } catch (e) { setError('Could not load blocked submissions') }
    finally { setLoading(false) }
  }

  const restore = async (row) => {
    setBusy(b => ({ ...b, [row.id]: 'restore' })); setNotice('')
    try {
      const r = await fetch('/api/admin/blocked-submissions', { method: 'POST', headers, body: JSON.stringify({ id: row.id }) })
      const res = await r.json()
      if (!r.ok) { setNotice(res.error || 'Could not move it to Requests'); return }
      const contactId = res.data?.id
      if (contactId && !res.already) notify(contactId, 'new_lead')
      setRows(prev => prev.map(x => x.id === row.id ? { ...x, restored_at: new Date().toISOString(), restored_contact_id: contactId } : x))
      setNotice(`${row.name || 'Submission'} moved to Requests. The team will get the new lead text in about a minute.`)
    } catch (e) { setNotice('Could not move it to Requests') }
    finally { setBusy(b => ({ ...b, [row.id]: null })) }
  }

  const remove = async (row) => {
    setBusy(b => ({ ...b, [row.id]: 'delete' })); setNotice('')
    try {
      const r = await fetch('/api/admin/blocked-submissions', { method: 'DELETE', headers, body: JSON.stringify({ id: row.id }) })
      const res = await r.json()
      if (!r.ok) { setNotice(res.error || 'Could not delete it'); return }
      setRows(prev => prev.filter(x => x.id !== row.id))
    } catch (e) { setNotice('Could not delete it') }
    finally { setBusy(b => ({ ...b, [row.id]: null })); setConfirmDelete(null) }
  }

  const formatPhone = (phone) => { if (!phone) return ''; const c = phone.replace(/\D/g, ''); if (c.length === 10) return '(' + c.slice(0,3) + ') ' + c.slice(3,6) + '-' + c.slice(6); if (c.length === 11 && c[0] === '1') return '(' + c.slice(1,4) + ') ' + c.slice(4,7) + '-' + c.slice(7); return phone }
  const formatDateTime = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

  if (user && user.role !== 'admin') {
    return <div className="px-4 py-12 text-center text-gray-400 text-sm">Only admins can see blocked submissions.</div>
  }

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="flex flex-col items-center gap-3"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /><p className="text-sm text-gray-400 animate-pulse">Loading blocked submissions...</p></div></div>

  const waiting = rows.filter(r => !r.restored_at).length

  return (
    <div className="px-4 py-5 sm:py-8">
      <div className="flex items-center justify-between mb-5 sm:mb-6 gap-3 animate-[fadeUp_0.3s_ease-out]">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight" style={{ textWrap: 'balance' }}>Blocked Submissions</h2>
          <p className="text-gray-400 text-sm mt-0.5" style={{ textWrap: 'pretty' }}>Website form entries the spam filter held back in the last 90 days. {waiting} not reviewed.</p>
        </div>
        <Link href="/admin/contacts" className="flex-shrink-0 px-3 py-2 text-xs font-semibold text-[#115997] bg-[#115997]/[0.06] rounded-lg hover:bg-[#115997]/[0.1] transition-all">Back To Requests</Link>
      </div>

      {notice && <div className="mb-4 rounded-xl p-3 text-sm bg-[#115997]/[0.06] border border-[#115997]/20 text-[#115997]">{notice}</div>}
      {error && (
        <div className="mb-4 rounded-xl p-4 text-sm bg-red-50 border border-red-200 text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={load} className="px-3 py-1.5 text-xs font-semibold bg-white border border-red-200 rounded-lg hover:bg-red-50">Try Again</button>
        </div>
      )}

      {!error && rows.length === 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-10 text-center">
          <p className="text-gray-500 font-medium">Nothing blocked in the last 90 days</p>
          <p className="text-sm text-gray-400 mt-1">Anything the spam filter holds back will show up here.</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-[fadeUp_0.4s_ease-out]">
          {rows.map((row, i) => {
            const isLastOdd = rows.length % 2 === 1 && i === rows.length - 1
            const isOpen = !!expanded[row.id]
            const restored = !!row.restored_at
            const matches = Array.isArray(row.matches) ? row.matches : []
            return (
              <div key={row.id} className={'bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col ' + (isLastOdd ? 'md:col-span-2 ' : '') + (restored ? 'opacity-70' : '')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{row.name || 'No name'}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(row.created_at)}</p>
                  </div>
                  <span className={'flex-shrink-0 inline-flex px-2.5 py-1 rounded-md text-[10px] font-semibold ' + (restored ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')}>{restored ? 'Moved To Requests' : reasonLabel(row.reason)}</span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3 text-sm">
                  <div className="min-w-0"><p className="text-xs text-gray-500 font-semibold">Phone</p><p className="text-gray-700 truncate">{formatPhone(row.phone) || '-'}</p></div>
                  <div className="min-w-0"><p className="text-xs text-gray-500 font-semibold">Email</p><p className="text-gray-700 truncate">{row.email || '-'}</p></div>
                  <div className="min-w-0"><p className="text-xs text-gray-500 font-semibold">Service</p><p className="text-gray-700 truncate">{row.service_type || '-'}</p></div>
                  <div className="min-w-0"><p className="text-xs text-gray-500 font-semibold">Address</p><p className="text-gray-700 truncate">{row.address || '-'}</p></div>
                </div>

                {row.message && (
                  <div className="mt-3">
                    <p className={'text-sm text-gray-600 whitespace-pre-line ' + (isOpen ? '' : 'line-clamp-3')}>{row.message}</p>
                    {row.message.length > 180 && <button onClick={() => setExpanded(e => ({ ...e, [row.id]: !isOpen }))} className="text-xs font-semibold text-[#115997] mt-1">{isOpen ? 'Show Less' : 'Show Full Message'}</button>}
                  </div>
                )}

                {!restored && matches.length > 0 && (
                  <p className="text-[11px] text-gray-400 mt-3">Why: {matches.slice(0, 6).map(matchLabel).join(', ')}{matches.length > 6 ? ` +${matches.length - 6} more` : ''}</p>
                )}

                <div className="flex items-center gap-2 pt-3 mt-auto border-t border-gray-100">
                  {restored ? (
                    row.restored_contact_id
                      ? <Link href={'/admin/contacts/' + row.restored_contact_id} className="flex-1 py-2.5 text-center text-sm font-semibold text-[#115997] bg-[#115997]/[0.06] rounded-lg hover:bg-[#115997]/[0.1]">Open Request</Link>
                      : <span className="flex-1 py-2.5 text-center text-sm text-gray-400">Moved To Requests</span>
                  ) : confirmDelete === row.id ? (
                    <>
                      <button onClick={() => setConfirmDelete(null)} className="flex-1 py-2.5 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Keep It</button>
                      <button onClick={() => remove(row)} disabled={busy[row.id] === 'delete'} className="flex-1 py-2.5 text-sm font-semibold text-white bg-red-500 rounded-lg hover:bg-red-600 disabled:opacity-50">{busy[row.id] === 'delete' ? 'Deleting...' : 'Delete For Good'}</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => setConfirmDelete(row.id)} className="flex-1 py-2.5 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">Delete</button>
                      <button onClick={() => restore(row)} disabled={!!busy[row.id] || !row.name || !row.phone} title={!row.name || !row.phone ? 'Needs a name and phone to become a request' : ''} className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#115997] rounded-lg hover:bg-[#0d4a7a] disabled:opacity-40">{busy[row.id] === 'restore' ? 'Moving...' : 'Move To Requests'}</button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
