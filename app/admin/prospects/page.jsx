'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import ProspectCSVImport from '../components/ProspectCSVImport'

const statuses = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New', bg: 'bg-blue-50 text-blue-700' },
  { value: 'contacted', label: 'Contacted', bg: 'bg-yellow-50 text-yellow-700' },
  { value: 'responded', label: 'Responded', bg: 'bg-green-50 text-green-700' },
  { value: 'meeting_set', label: 'Meeting Set', bg: 'bg-purple-50 text-purple-700' },
  { value: 'partner', label: 'Partner', bg: 'bg-emerald-50 text-emerald-700' },
  { value: 'not_interested', label: 'Not Interested', bg: 'bg-gray-100 text-gray-500' },
]

export default function ProspectsPage() {
  const [prospects, setProspects] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newProspect, setNewProspect] = useState({ name: '', email: '', phone: '', brokerage: '', area: '', address: '' })
  const [adding, setAdding] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [customerOnly, setCustomerOnly] = useState(false)

  useEffect(() => { fetchProspects() }, [])
  const fetchProspects = async () => { try { const r = await fetch('/api/admin/prospects'); const d = await r.json(); if (d.prospects) setProspects(d.prospects) } catch (err) {} finally { setLoading(false) } }

  const handleAddProspect = async (e) => {
    e.preventDefault(); if (!newProspect.name.trim()) return; setAdding(true)
    try { const r = await fetch('/api/admin/prospects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newProspect) }); if (r.ok) { setNewProspect({ name: '', email: '', phone: '', brokerage: '', area: '' }); setShowAddForm(false); fetchProspects() } } catch (err) {} finally { setAdding(false) }
  }

  const filtered = prospects.filter(p => { if (customerOnly && !p.is_customer) return false; if (filter !== 'all' && p.status !== filter) return false; if (search) { const q = search.toLowerCase(); return p.name?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q) || p.brokerage?.toLowerCase().includes(q) || p.area?.toLowerCase().includes(q) || p.phone?.includes(q) }; return true })

  const getStatusBadge = (status) => (statuses.find(s => s.value === status)?.bg || 'bg-gray-100 text-gray-600')
  const getStatusLabel = (status) => (statuses.find(s => s.value === status)?.label || status)
  const getStatusCount = (status) => status === 'all' ? prospects.length : prospects.filter(p => p.status === status).length
  const formatPhone = (phone) => { if (!phone) return ''; const c = phone.replace(/\D/g, ''); if (c.length === 10) return '(' + c.slice(0,3) + ') ' + c.slice(3,6) + '-' + c.slice(6); return phone }
  const timeAgo = (d) => { const s = Math.floor((Date.now() - new Date(d)) / 1000); if (s < 3600) return Math.floor(s/60) + 'm ago'; if (s < 86400) return Math.floor(s/3600) + 'h ago'; if (s < 604800) return Math.floor(s/86400) + 'd ago'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="flex flex-col items-center gap-3"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /><p className="text-sm text-gray-400 animate-pulse">Loading contacts...</p></div></div>

  return (
    <div className="px-4 py-5 sm:py-8">
      <div className="flex items-center justify-between mb-5 animate-[fadeUp_0.3s_ease-out]">
        <div><h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Contacts</h2><p className="text-gray-400 text-sm mt-0.5">{prospects.length} total</p></div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowHelp(true)} className="px-2.5 py-2 text-gray-400 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:text-gray-600 transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.065 2.05-1.37 2.772-1.153.508.153.942.535 1.025 1.059.108.685-.378 1.232-.816 1.627-.39.354-.816.659-.816 1.267V13m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></button>
          <button onClick={() => setShowImport(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-gray-500 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg><span className="hidden sm:inline">Import</span></button>
          <button onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-[#115997] rounded-xl hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20 transition-all active:scale-[0.97]"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg><span className="hidden sm:inline">Add</span></button>
        </div>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddProspect} className="bg-white rounded-xl shadow-sm p-4 sm:p-6 mb-5 border-2 border-[#115997]/20 animate-[fadeUp_0.2s_ease-out]">
          <h3 className="font-bold text-gray-900 mb-4 text-sm">Add Contact</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" placeholder="Name *" value={newProspect.name} onChange={(e) => setNewProspect(p => ({ ...p, name: e.target.value }))} required style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
            <input type="email" placeholder="Email" value={newProspect.email} onChange={(e) => setNewProspect(p => ({ ...p, email: e.target.value }))} style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
            <input type="tel" placeholder="Phone" value={newProspect.phone} onChange={(e) => setNewProspect(p => ({ ...p, phone: e.target.value }))} style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
            <input type="text" placeholder="Company" value={newProspect.brokerage} onChange={(e) => setNewProspect(p => ({ ...p, brokerage: e.target.value }))} style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
            <input type="text" placeholder="Service" value={newProspect.area} onChange={(e) => setNewProspect(p => ({ ...p, area: e.target.value }))} style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
            <input type="text" placeholder="Address" autoComplete="street-address" value={newProspect.address} onChange={(e) => setNewProspect(p => ({ ...p, address: e.target.value }))} style={{ fontSize: '16px' }} className="px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" />
          </div>
          <div className="flex items-center gap-2 mt-4"><button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2.5 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors">Cancel</button><button type="submit" disabled={adding || !newProspect.name.trim()} className="px-4 py-2.5 text-sm font-semibold text-white bg-[#115997] rounded-xl disabled:opacity-40 shadow-sm shadow-[#115997]/20 transition-all">{adding ? 'Adding...' : 'Add Contact'}</button></div>
        </form>
      )}

      {/* Tap a tile to filter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5 animate-[fadeUp_0.32s_ease-out]">
        {[
          { key: 'all', label: 'All Contacts', value: prospects.length, sub: 'Everyone in your list', tint: 'from-blue-500 to-[#115997]', on: filter === 'all' && !customerOnly, click: () => { setFilter('all'); setCustomerOnly(false) }, icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
          { key: 'customers', label: 'Past Customers', value: prospects.filter(p => p.is_customer).length, sub: 'Good for review texts', tint: 'from-emerald-500 to-emerald-700', on: customerOnly, click: () => { setCustomerOnly(v => !v); setFilter('all') }, icon: 'M5 13l4 4L19 7' },
          { key: 'new', label: 'Not Contacted Yet', value: getStatusCount('new'), sub: 'Reach out to these', tint: 'from-sky-400 to-sky-600', on: filter === 'new' && !customerOnly, click: () => { setFilter(filter === 'new' ? 'all' : 'new'); setCustomerOnly(false) }, icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
          { key: 'responded', label: 'Replied', value: getStatusCount('responded'), sub: 'Wrote or called back', tint: 'from-violet-500 to-violet-700', on: filter === 'responded' && !customerOnly, click: () => { setFilter(filter === 'responded' ? 'all' : 'responded'); setCustomerOnly(false) }, icon: 'M3 5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-5l-4 4v-4H5a2 2 0 01-2-2V5z' },
        ].map(t => (
          <button key={t.key} onClick={t.click} className={'text-left bg-white rounded-2xl border shadow-sm p-4 transition-all active:scale-[0.99] ' + (t.on ? 'border-[#115997] ring-2 ring-[#115997]/15' : 'border-gray-100 hover:shadow-md hover:border-gray-200')}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500">{t.label}</p>
              <span className={'w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center flex-shrink-0 shadow-sm ' + t.tint}><svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={t.icon} /></svg></span>
            </div>
            <p className="text-3xl font-bold text-gray-900 tabular-nums leading-none mt-1">{t.value}</p>
            <p className="text-[11px] font-semibold text-gray-400 mt-2">{t.sub}</p>
          </button>
        ))}
      </div>

      <div className="mb-4 animate-[fadeUp_0.35s_ease-out]"><div className="relative"><svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg><input type="text" placeholder="Search name, email, phone, company..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ fontSize: '16px' }} className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none transition-all" /></div></div>

      <div className="mb-4 -mx-4 px-4 overflow-x-auto scrollbar-hide animate-[fadeUp_0.4s_ease-out]"><div className="flex gap-2 min-w-max sm:min-w-0 sm:flex-wrap">{statuses.map((s) => <button key={s.value} onClick={() => setFilter(s.value)} className={'flex-shrink-0 px-3 sm:px-4 py-2 rounded-full text-sm font-semibold transition-all duration-150 ' + (filter === s.value ? 'bg-[#115997] text-white shadow-sm shadow-[#115997]/20' : 'bg-white text-gray-400 border border-gray-200 hover:border-gray-300 active:scale-95')}>{s.label}<span className={'ml-1.5 ' + (filter === s.value ? 'text-white/60' : 'text-gray-300')}>{getStatusCount(s.value)}</span></button>)}</div></div>

      <p className="text-sm text-gray-400 mb-3 animate-[fadeUp_0.45s_ease-out]">{filtered.length} result{filtered.length !== 1 ? 's' : ''}</p>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 animate-[fadeUp_0.5s_ease-out]">
        {filtered.length === 0 ? (
          <div className="p-8 sm:p-12 text-center"><p className="text-gray-400">{search ? 'No contacts match' : 'No contacts yet'}</p><div className="flex items-center justify-center gap-3 mt-4"><button onClick={() => setShowAddForm(true)} className="text-sm text-[#115997] font-semibold hover:underline">Add manually</button><span className="text-gray-300">or</span><button onClick={() => setShowImport(true)} className="text-sm text-[#115997] font-semibold hover:underline">Import Excel or CSV</button></div></div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50/80"><tr><th className="px-6 py-3 text-left text-xs font-bold text-gray-500">Name</th><th className="px-6 py-3 text-left text-xs font-bold text-gray-500">Address</th><th className="px-6 py-3 text-left text-xs font-bold text-gray-500">Contact</th><th className="px-6 py-3 text-left text-xs font-bold text-gray-500">Status</th><th className="px-6 py-3 text-left text-xs font-bold text-gray-500">Outreach</th><th className="px-6 py-3"></th></tr></thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="px-6 py-4"><div className="flex items-center gap-1.5 flex-wrap"><p className="font-semibold text-gray-900">{p.name}</p>{p.is_customer && <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700">Past Customer</span>}</div>{(p.brokerage || p.area) && <p className="text-xs text-gray-400">{[p.brokerage, p.area].filter(Boolean).join(' · ')}</p>}</td>
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-[260px]">{p.address || <span className="text-gray-300">No address</span>}</td>
                      <td className="px-6 py-4">{p.email && <p className="text-sm text-gray-400">{p.email}</p>}{p.phone && <p className="text-sm text-gray-400">{formatPhone(p.phone)}</p>}</td>
                      <td className="px-6 py-4"><span className={'inline-flex px-2.5 py-1 rounded-md text-[10px] font-semibold ' + getStatusBadge(p.status)}>{getStatusLabel(p.status)}</span></td>
                      <td className="px-6 py-4 text-sm text-gray-400 tabular-nums">{p.outreach_count || 0} sent</td>
                      <td className="px-6 py-4"><Link href={'/admin/prospects/' + p.id} className="text-[#115997] hover:text-[#0d4a7a] font-semibold text-sm opacity-0 group-hover:opacity-100 transition-opacity">View →</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden divide-y divide-gray-50">
              {filtered.map((p) => (
                <Link key={p.id} href={'/admin/prospects/' + p.id} className="block p-4 active:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between mb-1.5"><div className="min-w-0 flex-1"><p className="font-semibold text-gray-900 truncate">{p.name}</p>{p.is_customer && <span className="inline-flex mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700">Past Customer</span>}{p.brokerage && <p className="text-sm text-gray-400">{p.brokerage}</p>}</div><div className="flex flex-col items-end ml-3"><span className={'inline-flex px-2 py-0.5 rounded-md text-[9px] font-semibold ' + getStatusBadge(p.status)}>{getStatusLabel(p.status)}</span><p className="text-[10px] text-gray-300 mt-1">{timeAgo(p.created_at)}</p></div></div>
                  {p.address && <p className="text-xs text-gray-500 mt-1">{p.address}</p>}
                  {p.area && <p className="text-xs text-gray-400 mt-0.5">{p.area}</p>}
                  {p.phone && <p className="text-xs text-gray-300 mt-0.5">{formatPhone(p.phone)}</p>}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
      <ProspectCSVImport isOpen={showImport} onClose={() => setShowImport(false)} onImportComplete={fetchProspects} />

      {showHelp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowHelp(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100"><div className="w-8 h-1 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" /><div className="flex items-center justify-between"><h3 className="text-lg font-bold text-gray-900">Contacts Help</h3><button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button></div></div>
            <div className="p-5 space-y-5">
              <div><h4 className="text-sm font-bold text-gray-800 mb-1">What is this page?</h4><p className="text-sm text-gray-500 leading-relaxed">Your contact list. Website form submissions auto-create entries here, plus manual adds and CSV imports.</p></div>
              <div><h4 className="text-sm font-bold text-gray-800 mb-1">Status pipeline</h4><p className="text-sm text-gray-500 leading-relaxed">Contacts move from New to Contacted, Responded, Meeting Set and Partner. Tap a contact to update their status. Past customers are marked so you can send them review texts.</p></div>
            </div>
            <div className="p-5 border-t border-gray-100"><button onClick={() => setShowHelp(false)} className="w-full py-3 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a] transition-colors">Got it</button></div>
          </div>
        </div>
      )}
    </div>
  )
}