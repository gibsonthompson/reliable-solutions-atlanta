'use client'

// Customer texts on RSA's AI receptionist number, as a two-pane inbox (same
// layout as the VoiceAI Connect client Messages page). Data comes from
// VoiceAI Connect through /api/admin/inbox; names come from RSA's Contacts.

import { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react'
import Link from 'next/link'
import { CallLink } from '../components/EstimateFlow'

const BRAND = '#115997'

function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('1')) return `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
  return phone || ''
}
const last10 = (p) => String(p || '').replace(/\D/g, '').slice(-10)

function formatListTime(s) {
  if (!s) return ''
  const d = new Date(s)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = Math.floor((today - day) / 86400000)
  if (diff === 0) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return d.toLocaleDateString('en-US', { weekday: 'short' })
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function formatDayHeader(s) {
  const d = new Date(s)
  const now = new Date()
  const diff = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}
const formatMsgTime = (s) => (s ? new Date(s).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '')

const LABEL_STYLE = (label) => {
  const l = String(label || '').toLowerCase()
  if (l === 'reviews') return 'bg-amber-50 text-amber-700'
  if (l.includes('rsa')) return 'bg-sky-50 text-sky-700'
  if (l === 'api') return 'bg-gray-100 text-gray-500'
  return 'bg-purple-50 text-purple-700' // the AI receptionist or a dashboard user
}

function Avatar({ name, size = 44 }) {
  const letter = String(name || '').replace(/[^a-zA-Z]/g, '').charAt(0).toUpperCase()
  return (
    <div className="rounded-full flex items-center justify-center flex-shrink-0 font-semibold" style={{ width: size, height: size, fontSize: size * 0.4, backgroundColor: 'rgba(17,89,151,0.08)', color: BRAND }}>
      {letter || <svg style={{ width: size * 0.5, height: size * 0.5 }} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
    </div>
  )
}

export default function Inbox({ user }) {
  const headers = useMemo(() => ({ 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' }), [user])

  const [conversations, setConversations] = useState([])
  const [contacts, setContacts] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [notConfigured, setNotConfigured] = useState(false)

  const [active, setActive] = useState(null) // { id, phone, name, prospect_id }
  const [messages, setMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all') // all | unread
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const [showCompose, setShowCompose] = useState(false)
  const [composeSearch, setComposeSearch] = useState('')
  const [composePhone, setComposePhone] = useState('')

  const scrollRef = useRef(null)
  const stickRef = useRef(true)
  const inputRef = useRef(null)

  // Fill the space under the admin header so the composer is always in view.
  const rootRef = useRef(null)
  const [height, setHeight] = useState('calc(100dvh - 64px)')
  useLayoutEffect(() => {
    const compute = () => {
      const el = rootRef.current
      if (!el) return
      // Stretch to 16px above the bottom of the screen. The admin is zoomed on computers,
      // so measure how screen pixels map to page pixels instead of assuming 1 to 1.
      const rect = el.getBoundingClientRect()
      const scale = el.offsetHeight ? rect.height / el.offsetHeight : 1
      const h = el.offsetHeight + (window.innerHeight - 16 - rect.bottom) / (scale || 1)
      if (h > 320) setHeight(`${Math.round(h)}px`)
    }
    compute()
    const t = setTimeout(compute, 80)
    window.addEventListener('resize', compute)
    return () => { clearTimeout(t); window.removeEventListener('resize', compute) }
  }, [])

  const fetchList = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/inbox', { headers })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setListError(d.error || `HTTP ${r.status}`); setNotConfigured(!!d.not_configured); return }
      setListError(''); setNotConfigured(false)
      setConversations(d.conversations || [])
      setContacts(d.contacts || [])
    } catch (e) { setListError(e.message || 'Network error') }
    finally { setListLoading(false) }
  }, [headers])

  const fetchThread = useCallback(async (conv, markRead) => {
    if (!conv?.phone) return
    try {
      const qs = new URLSearchParams({ phone: conv.phone, ...(conv.id ? { conversation_id: conv.id } : {}), ...(markRead ? { mark_read: '1' } : {}) })
      const r = await fetch(`/api/admin/inbox/thread?${qs}`, { headers })
      const d = await r.json().catch(() => ({}))
      if (r.ok) {
        setMessages(prev => {
          // Keep any optimistic sends that have not come back from the server yet.
          const pending = prev.filter(m => m.pending)
          return [...(d.messages || []), ...pending.filter(p => !(d.messages || []).some(m => m.body === p.body && m.direction === 'outbound' && Math.abs(new Date(m.created_at) - new Date(p.created_at)) < 120000))]
        })
        if (markRead && conv.id) setConversations(prev => prev.map(c => c.id === conv.id ? { ...c, unread_count: 0 } : c))
      }
    } catch {}
  }, [headers])

  useEffect(() => { if (user) fetchList() }, [user, fetchList])

  // Keep the list fresh, and the open thread live.
  useEffect(() => {
    const t = setInterval(() => { fetchList(); if (active) fetchThread(active, (active.unread_count || 0) > 0) }, 10000)
    return () => clearInterval(t)
  }, [active, fetchList, fetchThread])

  const openConversation = async (conv) => {
    followUpFor.current = null // switching threads drops a pending estimate follow-up
    setActive(conv); setMessages([]); setSendError(''); setLoggedNote(''); setThreadLoading(true)
    stickRef.current = true
    await fetchThread(conv, (conv.unread_count || 0) > 0)
    setThreadLoading(false)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  // Deep link: /admin/messaging?to=+17705551234&name=Sarah opens (or starts) that thread.
  const deepLinked = useRef(false)
  const followUpFor = useRef(null)
  const [loggedNote, setLoggedNote] = useState('')
  useEffect(() => {
    if (deepLinked.current || listLoading) return
    const p = new URLSearchParams(window.location.search)
    const to = p.get('to')
    if (!to) return
    deepLinked.current = true
    startThread(to, p.get('name') || '')
    // From an estimate's Text button: the follow-up message is written and waiting,
    // and sending it logs the follow-up on that estimate.
    if (p.get('text')) setDraft(p.get('text'))
    if (p.get('estimate')) followUpFor.current = p.get('estimate')
    try { window.history.replaceState(null, '', window.location.pathname) } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listLoading])

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) el.scrollTop = el.scrollHeight
  }, [messages, active])

  const startThread = (phone, name) => {
    const key = last10(phone)
    if (key.length !== 10) return
    const existing = conversations.find(c => last10(c.phone) === key)
    if (existing) { openConversation(existing); return }
    const contact = contacts.find(c => last10(c.phone) === key)
    setActive({ id: null, phone: `+1${key}`, name: name || contact?.name || null, prospect_id: contact?.id || null, unread_count: 0 })
    setMessages([]); setSendError(''); setThreadLoading(false)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const send = async () => {
    const text = draft.trim()
    if (!text || !active || sending) return
    setSending(true); setSendError('')
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const optimistic = { id: `tmp-${key}`, direction: 'outbound', body: text, status: 'sending', label: 'You', created_at: new Date().toISOString(), pending: true }
    setMessages(prev => [...prev, optimistic])
    setDraft('')
    stickRef.current = true
    try {
      const r = await fetch('/api/admin/inbox/send', { method: 'POST', headers, body: JSON.stringify({ to: active.phone, body: text, client_key: key }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) {
        setMessages(prev => prev.map(m => m.id === optimistic.id ? { ...m, status: 'failed', pending: false } : m))
        setSendError(d.error || 'Text did not send')
        setDraft(text)
      } else {
        setMessages(prev => prev.map(m => m.id === optimistic.id ? { ...m, id: d.id || m.id, status: 'sent' } : m))
        if (followUpFor.current) {
          const estimateId = followUpFor.current
          followUpFor.current = null
          fetch('/api/admin/estimates', { method: 'POST', headers, body: JSON.stringify({ action: 'follow_up', id: estimateId, method: 'text', note: text }) })
            .then(r => r.json()).then(fu => {
              if (fu?.next_follow_up) setLoggedNote(`Logged as a follow-up. Next one ${new Date(fu.next_follow_up + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}.`)
            }).catch(() => {})
        }
        // Refresh the list (a brand new thread gets its conversation id from it)
        // and the thread (delivery status).
        await fetchList()
        fetchThread(active, false)
      }
    } catch (e) {
      setMessages(prev => prev.map(m => m.id === optimistic.id ? { ...m, status: 'failed', pending: false } : m))
      setSendError('Network error, text did not send')
      setDraft(text)
    } finally { setSending(false); inputRef.current?.focus() }
  }

  // Once the list refreshes after a first text, attach the new conversation id.
  useEffect(() => {
    if (active && !active.id) {
      const match = conversations.find(c => last10(c.phone) === last10(active.phone))
      if (match) setActive(a => ({ ...a, id: match.id }))
    }
  }, [conversations, active])

  const convName = (c) => c.name || formatPhone(c.phone)
  const unreadTotal = conversations.reduce((n, c) => n + (c.unread_count || 0), 0)

  const visible = conversations
    .filter(c => filter === 'all' || (c.unread_count || 0) > 0)
    .filter(c => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      const qd = search.replace(/\D/g, '')
      return convName(c).toLowerCase().includes(q) || (qd.length >= 3 && last10(c.phone).includes(qd)) || (c.last_message_preview || '').toLowerCase().includes(q)
    })

  const composeList = useMemo(() => {
    const q = composeSearch.trim().toLowerCase()
    const qd = composeSearch.replace(/\D/g, '')
    const list = !q ? contacts : contacts.filter(c => (c.name || '').toLowerCase().includes(q) || (qd.length >= 3 && last10(c.phone).includes(qd)))
    return list.slice(0, 60)
  }, [contacts, composeSearch])

  // Group the thread by day for readable history.
  const grouped = useMemo(() => {
    const out = []
    let lastDay = ''
    for (const m of messages) {
      const day = new Date(m.created_at).toDateString()
      if (day !== lastDay) { out.push({ type: 'day', key: `d-${day}`, at: m.created_at }); lastDay = day }
      out.push({ type: 'msg', key: m.id, m })
    }
    return out
  }, [messages])

  if (notConfigured) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
        <p className="font-semibold text-gray-800">Customer texting isn&apos;t connected yet</p>
        <p className="text-sm text-gray-500 mt-1">Add VOICEAI_API_KEY and VOICEAI_RSA_CLIENT_ID in Vercel, then redeploy.</p>
      </div>
    )
  }

  return (
    <div ref={rootRef} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex" style={{ height }}>
      {/* Conversation list */}
      <div className={(active ? 'hidden lg:flex' : 'flex') + ' flex-col w-full lg:w-[360px] lg:border-r border-gray-100 min-h-0'}>
        <div className="px-3 pt-3 pb-2 space-y-2 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, number, text..." style={{ fontSize: '16px' }} className="w-full pl-9 pr-3 h-10 bg-[#F5F6F8] border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] transition-all" />
            </div>
            <button onClick={() => { setComposeSearch(''); setComposePhone(''); setShowCompose(true) }} className="flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-white text-sm font-semibold flex-shrink-0 shadow-sm hover:opacity-90 transition-opacity" style={{ backgroundColor: BRAND }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
              New
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[['all', 'All', conversations.length], ['unread', 'Unread', conversations.filter(c => c.unread_count > 0).length]].map(([k, label, n]) => (
              <button key={k} onClick={() => setFilter(k)} className={'py-1.5 rounded-lg text-xs font-semibold transition-colors ' + (filter === k ? 'text-white' : 'bg-gray-50 text-gray-500 hover:bg-gray-100')} style={filter === k ? { backgroundColor: BRAND } : undefined}>
                {label} <span className={filter === k ? 'text-white/70' : 'text-gray-400'}>{n}</span>
              </button>
            ))}
          </div>
        </div>
        {listError && !listLoading && (
          <div className="mx-4 mb-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2">
            <p className="text-xs text-amber-800">Couldn&apos;t load texts: {listError}</p>
            <button onClick={fetchList} className="text-xs font-semibold text-amber-800 underline flex-shrink-0">Retry</button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {listLoading ? (
            <div className="flex items-center justify-center py-12"><div className="w-6 h-6 border-[3px] border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
          ) : visible.length === 0 ? (
            <div className="text-center py-12 px-6">
              <p className="text-sm text-gray-400">{search ? 'No texts match' : filter === 'unread' ? 'No unread texts' : 'No customer texts yet'}</p>
              {!search && filter === 'all' && <p className="text-xs text-gray-400 mt-1">Review requests and customer replies show up here.</p>}
            </div>
          ) : visible.map(c => {
            const isActive = active && ((active.id && active.id === c.id) || last10(active.phone) === last10(c.phone))
            return (
              <button key={c.id} onClick={() => openConversation(c)} className={'w-full text-left px-4 py-3 flex items-center gap-3 border-b border-gray-50 transition-colors ' + (isActive ? 'bg-[#115997]/[0.05]' : 'hover:bg-gray-50')}>
                <Avatar name={c.name || ''} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={'text-sm truncate ' + (c.unread_count > 0 ? 'font-bold text-gray-900' : 'font-semibold text-gray-800')}>{convName(c)}</span>
                    <span className="text-[10px] text-gray-400 flex-shrink-0">{formatListTime(c.last_message_at)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className={'text-xs truncate ' + (c.unread_count > 0 ? 'text-gray-800' : 'text-gray-400')}>{c.last_direction === 'outbound' ? 'You: ' : ''}{c.last_message_preview || 'No messages'}</span>
                    {c.unread_count > 0 && <span className="min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center flex-shrink-0" style={{ backgroundColor: BRAND }}>{c.unread_count > 9 ? '9+' : c.unread_count}</span>}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
        {unreadTotal > 0 && filter === 'all' && <div className="px-4 py-2 border-t border-gray-100 text-[11px] text-gray-400">{unreadTotal} unread</div>}
      </div>

      {/* Thread */}
      <div className={(active ? 'flex' : 'hidden lg:flex') + ' flex-col flex-1 min-h-0 min-w-0'}>
        {!active ? (
          <div className="flex-1 flex items-center justify-center bg-[#FAFBFC]">
            <div className="text-center px-6">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
              <p className="text-sm font-semibold text-gray-500">Select a conversation</p>
              <p className="text-xs text-gray-400 mt-1">Every customer text, in one place</p>
            </div>
          </div>
        ) : (
          <>
            <div className="px-4 py-3 flex items-center gap-3 border-b border-gray-100">
              <button onClick={() => setActive(null)} className="lg:hidden p-1 text-gray-500" aria-label="Back">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <Avatar name={active.name || ''} size={38} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 truncate">{active.name || formatPhone(active.phone)}</p>
                {active.name && <p className="text-[11px] text-gray-400">{formatPhone(active.phone)}</p>}
              </div>
              <Link href={active.prospect_id ? `/admin/prospects/${active.prospect_id}` : `/admin/contacts?q=${String(active.phone || '').replace(/\D/g, '').slice(-10)}`} className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#115997]/[0.07] text-[#115997] hover:bg-[#115997]/[0.12] flex-shrink-0">Open Contact</Link>
              <CallLink phone={active.phone} user={user} className="p-2 rounded-lg flex-shrink-0" style={{ backgroundColor: 'rgba(17,89,151,0.07)', color: BRAND }} ariaLabel="Call">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
              </CallLink>
            </div>

            <div ref={scrollRef} onScroll={(e) => { const el = e.currentTarget; stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }} className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-[#FAFBFC]">
              {threadLoading && messages.length === 0 ? (
                <div className="flex items-center justify-center py-12"><div className="w-6 h-6 border-[3px] border-[#115997] border-t-transparent rounded-full animate-spin" /></div>
              ) : messages.length === 0 ? (
                <p className="text-center text-xs text-gray-400 py-12">No texts yet. Send the first one below.</p>
              ) : grouped.map(item => item.type === 'day' ? (
                <div key={item.key} className="flex justify-center py-1"><span className="text-[10px] font-semibold text-gray-400 bg-white border border-gray-100 rounded-full px-2.5 py-0.5">{formatDayHeader(item.at)}</span></div>
              ) : (() => {
                const m = item.m
                const out = m.direction === 'outbound'
                return (
                  <div key={item.key} className={'flex ' + (out ? 'justify-end' : 'justify-start')}>
                    <div className="max-w-[80%] sm:max-w-[65%]">
                      <div className={'rounded-2xl px-3.5 py-2.5 ' + (out ? 'text-white' : 'bg-white border border-gray-100 text-gray-800')} style={{ backgroundColor: out ? (m.status === 'failed' ? '#b91c1c' : BRAND) : undefined, borderBottomRightRadius: out ? 4 : 16, borderBottomLeftRadius: out ? 16 : 4 }}>
                        <p dir="auto" className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">{m.body}</p>
                      </div>
                      <div className={'flex items-center gap-1.5 mt-0.5 px-1 ' + (out ? 'justify-end' : '')}>
                        <span className="text-[10px] text-gray-400">{formatMsgTime(m.created_at)}</span>
                        {out && m.label && <span className={'text-[9px] font-semibold px-1.5 rounded-full ' + LABEL_STYLE(m.label)}>{m.label}</span>}
                        {out && m.status === 'sending' && <span className="text-[10px] text-gray-400">Sending...</span>}
                        {out && m.status === 'sent' && <span className="text-[10px] text-gray-400">Sent</span>}
                        {out && m.status === 'delivered' && <span className="text-[10px] text-green-600 font-semibold">Delivered</span>}
                        {out && m.status === 'failed' && <span className="text-[10px] text-red-600 font-semibold">Not delivered{m.error ? `: ${m.error}` : ''}</span>}
                      </div>
                    </div>
                  </div>
                )
              })())}
            </div>

            <div className="px-3 sm:px-4 py-3 border-t border-gray-100 bg-white">
              {sendError && <p className="text-xs text-red-600 mb-2">{sendError}</p>}
              {followUpFor.current && !loggedNote && <p className="text-xs text-violet-700 bg-violet-50 rounded-lg px-2.5 py-1.5 mb-2">Estimate follow-up: sending this logs it and sets the next follow-up.</p>}
              {loggedNote && <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-2.5 py-1.5 mb-2">{loggedNote}</p>}
              <div className="flex items-end gap-2">
                <textarea ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder="Type a text..." rows={1} style={{ fontSize: '16px' }} className="flex-1 px-4 py-2.5 rounded-2xl bg-[#F5F6F8] border border-gray-200 text-sm resize-none outline-none focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] max-h-32" />
                <button onClick={send} disabled={!draft.trim() || sending} className="h-11 px-4 rounded-xl text-white font-semibold text-sm disabled:opacity-40 flex-shrink-0" style={{ backgroundColor: BRAND }}>
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
              <p className="text-[10px] text-gray-400 mt-1.5 text-center">Sent from the AI receptionist number. Enter to send, Shift+Enter for a new line.</p>
            </div>
          </>
        )}
      </div>

      {/* New text */}
      {showCompose && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={() => setShowCompose(false)}>
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900">New Text</h3>
              <button onClick={() => setShowCompose(false)} className="text-gray-400 hover:text-gray-600" aria-label="Close">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="relative mb-2">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input autoFocus value={composeSearch} onChange={(e) => setComposeSearch(e.target.value)} placeholder="Search contacts" style={{ fontSize: '16px' }} className="w-full pl-9 pr-3 py-2 bg-[#F5F6F8] border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997]" />
            </div>
            <div className="flex-1 overflow-y-auto -mx-1 px-1 mb-3 min-h-[120px]">
              {composeList.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">No contacts match. Enter a number below.</p>
              ) : composeList.map(c => (
                <button key={c.id} onClick={() => { startThread(c.phone, c.name || ''); setShowCompose(false) }} className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 text-left">
                  <Avatar name={c.name || ''} size={34} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{c.name || formatPhone(c.phone)}</p>
                    <p className="text-[11px] text-gray-400">{formatPhone(c.phone)}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="border-t border-gray-100 pt-3">
              <p className="text-[11px] font-semibold text-gray-500 mb-1.5">Or Enter A Number</p>
              <div className="flex gap-2">
                <input value={composePhone} onChange={(e) => setComposePhone(e.target.value)} placeholder="(770) 555-1234" inputMode="tel" style={{ fontSize: '16px' }} className="flex-1 min-w-0 px-3 py-2 bg-[#F5F6F8] border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997]" />
                <button onClick={() => { if (last10(composePhone).length === 10) { startThread(composePhone, ''); setShowCompose(false) } }} disabled={last10(composePhone).length !== 10} className="px-4 rounded-xl text-white text-sm font-semibold disabled:opacity-40" style={{ backgroundColor: BRAND }}>Start</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
