'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useAdminAuth } from '../layout'
import ProspectCSVImport from '../components/ProspectCSVImport'
import { phoneKey, formatPhoneDisplay, personalizeMessage, smsSegments, firstNameFrom } from '../../../lib/reviews'
import { trackedUrl, swapReviewLink, SAMPLE_CODE } from '../../../lib/review-tracking'

const BATCH_SIZE = 10

const FILTERS = [
  { key: 'not_asked', label: 'Not Asked' },
  { key: 'sent', label: 'Asked' },
  { key: 'opened', label: 'Opened' },
  { key: 'not_opened', label: 'Not Opened' },
  { key: 'failed', label: 'Failed' },
  { key: 'all', label: 'All' },
]
const isOpened = (r) => r.reviewStatus === 'sent' && !!r.lastRequest?.opened_at
const isNotOpened = (r) => r.reviewStatus === 'sent' && !!r.lastRequest?.link_code && !r.lastRequest?.opened_at && !r.lastRequest?.reviewed_at
const matchFilter = (r, f) => f === 'all' ? true : f === 'opened' ? isOpened(r) : f === 'not_opened' ? isNotOpened(r) : r.reviewStatus === f
const REMINDER_DAYS = [2, 3, 5, 7]
const SAMPLE_LINK = trackedUrl(SAMPLE_CODE)

const SOURCE_STYLE = {
  website: { label: 'Website', cls: 'bg-sky-50 text-sky-700' },
  meta_ads: { label: 'Meta Ads', cls: 'bg-indigo-50 text-indigo-700' },
  customer_list: { label: 'Past Customer', cls: 'bg-emerald-50 text-emerald-700' },
  csv_import: { label: 'Imported', cls: 'bg-gray-100 text-gray-600' },
  manual: { label: 'Manual', cls: 'bg-amber-50 text-amber-700' },
  referral: { label: 'Referral', cls: 'bg-pink-50 text-pink-700' },
  google: { label: 'Google', cls: 'bg-blue-50 text-blue-700' },
}

const STATUS_STYLE = {
  sent: 'bg-green-50 text-green-700',
  failed: 'bg-red-50 text-red-700',
  not_asked: 'bg-gray-100 text-gray-500',
  no_phone: 'bg-amber-50 text-amber-700',
}

const fmtDate = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fmtWhen = (d) => new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const fmtDay = (d) => new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' })

// What happened after the review text: opened, reminder, reviewed.
function TrackPills({ req, reminder }) {
  if (!req || req.status !== 'sent') return null
  const pills = []
  if (req.reviewed_at) pills.push(<span key="rv" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">Reviewed</span>)
  if (req.opened_at) {
    pills.push(<span key="op" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">Opened {fmtWhen(req.opened_at)}{req.open_count > 1 ? ` · ${req.open_count}x` : ''}</span>)
  } else if (req.link_code) {
    pills.push(<span key="no" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-600">Not Opened Yet</span>)
  } else {
    pills.push(<span key="nt" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-50 text-gray-400">Sent Before Tracking</span>)
  }
  if (reminder) {
    if (reminder.status === 'scheduled' || reminder.status === 'sending') pills.push(<span key="rm" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700">Reminder {fmtDay(reminder.send_at)}</span>)
    else if (reminder.status === 'sent') pills.push(<span key="rm" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-50 text-violet-700">Reminder Sent {fmtDate(reminder.sent_at || reminder.send_at)}</span>)
    else if (reminder.status === 'failed') pills.push(<span key="rm" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700">Reminder Failed</span>)
  }
  return pills
}

export default function ReviewsPage() {
  const { user, hasPermission } = useAdminAuth()
  const allowed = hasPermission('messaging')

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [contacts, setContacts] = useState([])
  const [requests, setRequests] = useState([])
  const [reminders, setReminders] = useState([])
  const [savedReminder, setSavedReminder] = useState(null) // { on, days, template }
  const [reminderOn, setReminderOn] = useState(true)
  const [reminderDays, setReminderDays] = useState(3)
  const [reminderTemplate, setReminderTemplate] = useState('')
  const [markingId, setMarkingId] = useState(null)

  const [savedLink, setSavedLink] = useState('')
  const [savedTemplate, setSavedTemplate] = useState('')
  const [link, setLink] = useState('')
  const [template, setTemplate] = useState('')
  const [saving, setSaving] = useState(false)
  const [settingsMsg, setSettingsMsg] = useState('')

  const [filter, setFilter] = useState('not_asked')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(new Set())

  const [showConfirm, setShowConfirm] = useState(false)
  const [progress, setProgress] = useState(null) // { done, total, sent, failed, skipped, running }
  const [failures, setFailures] = useState([])
  const [banner, setBanner] = useState(null) // { type, text }
  const [confirmingRow, setConfirmingRow] = useState(null)
  const [rowSending, setRowSending] = useState(null)
  const [showImport, setShowImport] = useState(false)

  const stopRef = useRef(false)
  const textareaRef = useRef(null)

  const headers = useMemo(() => ({ 'Content-Type': 'application/json', 'x-admin-user-id': user?.id || '' }), [user])

  useEffect(() => { if (user && allowed) fetchAll() }, [user])

  const fetchAll = async () => {
    setLoadError('')
    try {
      const r = await fetch('/api/admin/reviews', { headers })
      const d = await r.json()
      if (!r.ok) { setLoadError(d.error || `HTTP ${r.status}`); return }
      setContacts(d.contacts || [])
      setRequests(d.requests || [])
      setReminders(d.reminders || [])
      if (!savedReminder) {
        const rm = { on: d.settings.reminder_on !== false, days: d.settings.reminder_days || 3, template: d.settings.reminder_template || '' }
        setSavedReminder(rm); setReminderOn(rm.on); setReminderDays(rm.days); setReminderTemplate(rm.template)
      }
      if (!savedTemplate) {
        // The message box shows exactly what gets sent, so an older saved
        // {link} placeholder is shown as the real link.
        const shown = String(d.settings.message_template || '').replace(/\{link\}/gi, d.settings.review_link || '')
        setSavedLink(d.settings.review_link); setLink(d.settings.review_link)
        setSavedTemplate(shown); setTemplate(shown)
      }
    } catch (e) { setLoadError(e.message || 'Network error') }
    finally { setLoading(false) }
  }

  // The reminder for each review text: the one still waiting, else the latest.
  const reminderByRequest = useMemo(() => {
    const m = new Map()
    for (const q of reminders) {
      if (!q.review_request_id) continue
      const prev = m.get(q.review_request_id)
      const live = q.status === 'scheduled' || q.status === 'sending'
      if (!prev || (live && !(prev.status === 'scheduled' || prev.status === 'sending'))) m.set(q.review_request_id, q)
    }
    return m
  }, [reminders])

  // One row per phone number. The same person often has several contact records
  // (repeat website submissions), and they should only ever get one review text.
  const rows = useMemo(() => {
    const latestByPhone = new Map()
    for (const req of requests) {
      const key = phoneKey(req.phone_snapshot)
      if (!key) continue
      const prev = latestByPhone.get(key)
      // A successful send always wins over a later failure for "has this person been asked".
      if (!prev || (req.status === 'sent' && prev.status !== 'sent')) latestByPhone.set(key, req)
    }

    // A person counts as a past customer if any of their records says so
    // (a website lead who later showed up on the customer list).
    const customerKeys = new Set(contacts.filter(c => c.is_customer).map(c => phoneKey(c.phone)).filter(Boolean))

    const seen = new Set()
    const out = []
    for (const c of contacts) {
      const key = phoneKey(c.phone)
      if (key) {
        if (seen.has(key)) continue
        seen.add(key)
      }
      const req = key ? latestByPhone.get(key) : null
      const reviewStatus = !key ? 'no_phone' : req ? req.status : 'not_asked'
      const reminder = req ? reminderByRequest.get(req.id) || null : null
      out.push({ ...c, key, reviewStatus, lastRequest: req || null, reminder, isCustomer: !!c.is_customer || (key && customerKeys.has(key)) })
    }
    return out
  }, [contacts, requests, reminderByRequest])

  const duplicatesHidden = useMemo(() => contacts.filter(c => phoneKey(c.phone)).length - rows.filter(r => r.key).length, [contacts, rows])

  // Review requests are for people who actually had work done, so once any
  // past customers exist the list starts on them. One tap shows everyone.
  const customerCount = useMemo(() => rows.filter(r => r.isCustomer).length, [rows])
  const [customersOnlyPick, setCustomersOnly] = useState(null)
  const customersOnly = customersOnlyPick === null ? customerCount > 0 : customersOnlyPick
  const scoped = useMemo(() => (customersOnly ? rows.filter(r => r.isCustomer) : rows), [rows, customersOnly])

  const counts = useMemo(() => ({
    all: scoped.length,
    not_asked: scoped.filter(r => r.reviewStatus === 'not_asked').length,
    sent: scoped.filter(r => r.reviewStatus === 'sent').length,
    failed: scoped.filter(r => r.reviewStatus === 'failed').length,
    opened: scoped.filter(isOpened).length,
    not_opened: scoped.filter(isNotOpened).length,
    tracked: scoped.filter(r => r.reviewStatus === 'sent' && r.lastRequest?.link_code).length,
  }), [scoped])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    return scoped
      .filter(r => matchFilter(r, filter))
      .filter(r => !q || r.name?.toLowerCase().includes(q) || r.email?.toLowerCase().includes(q) || (qDigits && r.key.includes(qDigits)))
  }, [scoped, filter, search])

  const sendableVisible = visible.filter(r => r.key)
  const selectedRows = rows.filter(r => selected.has(r.id))
  const selectedAlreadyAsked = selectedRows.filter(r => r.reviewStatus === 'sent').length

  // The review link is whatever link is in the message (pasted or inserted).
  const messageLink = (template.match(/https?:\/\/[^\s]+/i) || [])[0] || ''
  const effectiveLink = messageLink || (/\{link\}/i.test(template) ? link.trim() : '')
  const reminderDirty = !!savedReminder && (reminderOn !== savedReminder.on || reminderDays !== savedReminder.days || reminderTemplate !== savedReminder.template)
  const templateDirty = template !== savedTemplate || reminderDirty
  const reminderValid = !reminderOn || (/\{link\}/i.test(reminderTemplate) && reminderTemplate.trim().length > 0)
  const templateValid = !!effectiveLink && template.trim().length > 0

  const previewName = selectedRows[0]?.name || visible[0]?.name || 'Sarah Johnson'
  // Each person gets their own tracked link, so the preview shows one.
  const preview = swapReviewLink(personalizeMessage(template, { name: previewName, link: effectiveLink }), effectiveLink, SAMPLE_LINK)
  const reminderPreview = personalizeMessage(reminderTemplate, { name: previewName, link: SAMPLE_LINK })
  const segments = smsSegments(preview)

  const toggle = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const selectAllVisible = () => setSelected(new Set(sendableVisible.map(r => r.id)))
  const clearSelection = () => setSelected(new Set())

  const insertToken = (token) => {
    const el = textareaRef.current
    if (!el) { setTemplate(t => t + token); return }
    const start = el.selectionStart ?? template.length
    const end = el.selectionEnd ?? template.length
    const next = template.slice(0, start) + token + template.slice(end)
    setTemplate(next)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + token.length, start + token.length) })
  }

  const saveSettings = async () => {
    setSaving(true); setSettingsMsg('')
    try {
      const r = await fetch('/api/admin/reviews', { method: 'PUT', headers, body: JSON.stringify({ review_link: effectiveLink, message_template: template, reminder_on: reminderOn, reminder_days: reminderDays, reminder_template: reminderTemplate }) })
      const d = await r.json()
      if (!r.ok) { setSettingsMsg(d.error || 'Save failed'); return false }
      setSavedLink(d.settings.review_link); setLink(d.settings.review_link)
      setSavedTemplate(template)
      setSavedReminder({ on: reminderOn, days: reminderDays, template: reminderTemplate })
      setSettingsMsg('Saved')
      setTimeout(() => setSettingsMsg(''), 2500)
      return true
    } catch (e) { setSettingsMsg('Save failed'); return false }
    finally { setSaving(false) }
  }

  const markReviewed = async (row, reviewed) => {
    if (!row.lastRequest) return
    setMarkingId(row.id)
    try {
      const r = await fetch('/api/admin/reviews', { method: 'PATCH', headers, body: JSON.stringify({ request_id: row.lastRequest.id, reviewed }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Could not save')
      fetchAll()
    } catch (e) { setBanner({ type: 'error', text: e.message }) }
    finally { setMarkingId(null) }
  }

  const postBatch = async (ids, allowResend) => {
    const r = await fetch('/api/admin/reviews/send', {
      method: 'POST', headers,
      body: JSON.stringify({ prospect_ids: ids, message_template: template, review_link: effectiveLink, allow_resend: !!allowResend }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`)
    return d
  }

  const runBulkSend = async () => {
    setShowConfirm(false); setBanner(null); setFailures([])
    if (templateDirty) { const ok = await saveSettings(); if (!ok) { setBanner({ type: 'error', text: 'Fix the message before sending.' }); return } }

    const ids = selectedRows.filter(r => r.key).map(r => r.id)
    const total = ids.length
    stopRef.current = false
    let sent = 0, failed = 0, skipped = 0, done = 0
    const failList = []
    setProgress({ done, total, sent, failed, skipped, running: true })

    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      if (stopRef.current) break
      const chunk = ids.slice(i, i + BATCH_SIZE)
      try {
        const d = await postBatch(chunk, false)
        sent += d.summary.sent; failed += d.summary.failed; skipped += d.summary.skipped
        for (const res of d.results) if (res.status !== 'sent') failList.push(res)
        if (d.stopped) { stopRef.current = true; done += chunk.length; setProgress({ done, total, sent, failed, skipped, running: true }); break }
      } catch (e) {
        failed += chunk.length
        for (const id of chunk) failList.push({ prospect_id: id, name: rows.find(r => r.id === id)?.name, status: 'failed', reason: e.message })
      }
      done += chunk.length
      setProgress({ done, total, sent, failed, skipped, running: true })
    }

    const stopped = stopRef.current && done < total
    setProgress(null)
    setFailures(failList)
    setSelected(new Set())
    setBanner({
      type: failed > 0 ? 'warn' : 'success',
      text: `${stopped ? 'Stopped. ' : ''}Sent ${sent} review text${sent === 1 ? '' : 's'}${failed ? `, ${failed} failed` : ''}${skipped ? `, ${skipped} skipped` : ''}.`,
    })
    fetchAll()
  }

  const sendOne = async (row) => {
    if (confirmingRow !== row.id) {
      setConfirmingRow(row.id)
      setTimeout(() => setConfirmingRow(c => (c === row.id ? null : c)), 4000)
      return
    }
    setConfirmingRow(null); setRowSending(row.id); setBanner(null)
    try {
      if (templateDirty) { const ok = await saveSettings(); if (!ok) return }
      const d = await postBatch([row.id], row.reviewStatus === 'sent')
      const res = d.results[0]
      if (res.status === 'sent') setBanner({ type: 'success', text: `Review text sent to ${firstNameFrom(row.name) || row.name || formatPhoneDisplay(row.phone)}.` })
      else setBanner({ type: 'error', text: `${row.name || 'Contact'}: ${res.reason || 'not sent'}` })
      fetchAll()
    } catch (e) { setBanner({ type: 'error', text: e.message }) }
    finally { setRowSending(null) }
  }

  if (!allowed) return <div className="px-4 py-16 text-center"><p className="text-gray-400 font-medium">You don{"'"}t have permission to send messages</p></div>
  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="flex flex-col items-center gap-3"><div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin" /><p className="text-sm text-gray-400 animate-pulse">Loading...</p></div></div>

  const stats = [
    { label: customersOnly ? 'Past Customers' : 'Contacts', value: counts.all, cls: 'text-gray-900', tint: 'bg-white' },
    { label: 'Not Asked Yet', value: counts.not_asked, cls: 'text-[#115997]', tint: 'bg-[#115997]/[0.04]' },
    { label: 'Review Texts Sent', value: counts.sent, cls: 'text-green-700', tint: 'bg-green-50/60' },
    { label: counts.tracked ? `Opened The Link · ${Math.round((counts.opened / counts.tracked) * 100)}%` : 'Opened The Link', value: counts.opened, cls: 'text-emerald-700', tint: 'bg-emerald-50/60' },
  ]

  return (
    <div className="px-4 py-5 sm:py-8 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-5 animate-[fadeUp_0.3s_ease-out]">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight [text-wrap:balance]">Google Reviews</h2>
          <p className="text-gray-400 text-sm mt-0.5 [text-wrap:pretty]">Text each contact a personal review request with their name</p>
        </div>
        <button onClick={() => setShowImport(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-[#115997] rounded-xl hover:bg-[#0d4a7a] shadow-sm shadow-[#115997]/20 transition-all active:scale-[0.97] flex-shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          Import Excel
        </button>
      </div>

      {loadError && (
        <div className="mb-4 rounded-xl p-3 bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
          <p className="text-sm text-amber-800">Could not load reviews: {loadError}</p>
          <button onClick={fetchAll} className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-white border border-amber-200 rounded-lg">Retry</button>
        </div>
      )}

      {banner && (
        <div className={'mb-4 rounded-xl p-3 text-sm border flex items-start justify-between gap-3 ' + (banner.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : banner.type === 'warn' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-200 text-red-700')}>
          <div className="min-w-0">
            <p className="font-semibold">{banner.text}</p>
            {failures.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 text-xs">
                {failures.map((f, i) => <li key={i}>{f.name || 'Contact'}: {f.reason || f.status}</li>)}
              </ul>
            )}
          </div>
          <button onClick={() => { setBanner(null); setFailures([]) }} className="opacity-60 hover:opacity-100 flex-shrink-0"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 animate-[fadeUp_0.35s_ease-out]">
        {stats.map(s => (
          <div key={s.label} className={'rounded-xl border border-gray-100 shadow-sm px-4 py-3 ' + s.tint}>
            <p className={'text-2xl font-bold tabular-nums ' + s.cls}>{s.value}</p>
            <p className="text-xs text-gray-500 font-medium mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        {/* Message */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 animate-[fadeUp_0.4s_ease-out] lg:sticky lg:top-4">
          <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
            <h3 className="font-bold text-gray-900 text-sm">Review Message</h3>
            {settingsMsg ? (
              <span className={'text-xs font-semibold ' + (settingsMsg === 'Saved' ? 'text-green-600' : 'text-red-600')}>{settingsMsg}</span>
            ) : templateDirty ? (
              <button onClick={saveSettings} disabled={saving || !templateValid || !reminderValid} className="px-3 py-1.5 text-xs font-semibold text-white bg-[#115997] rounded-lg disabled:opacity-40">{saving ? 'Saving...' : 'Save Changes'}</button>
            ) : (
              <span className="text-xs text-gray-400">Saved</span>
            )}
          </div>
          <div className="p-4 sm:p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-gray-500">Message</label>
                <div className="flex gap-1.5">
                  <button onClick={() => insertToken('{first_name}')} className="px-2 py-1 text-[11px] font-semibold rounded-md bg-purple-50 text-purple-700 hover:bg-purple-100">+ First Name</button>
                  {!messageLink && <button onClick={() => insertToken((template && !/\s$/.test(template) ? ' ' : '') + (link || savedLink))} className="px-2 py-1 text-[11px] font-semibold rounded-md bg-sky-50 text-sky-700 hover:bg-sky-100">+ Review Link</button>}
                </div>
              </div>
              <textarea ref={textareaRef} value={template} onChange={(e) => setTemplate(e.target.value)} rows={5} style={{ fontSize: '16px' }} className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none resize-none" />
              {effectiveLink ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-green-50 px-2.5 py-1.5">
                  <p className="text-[11px] font-semibold text-green-700 min-w-0 truncate">Review link included</p>
                  <a href={effectiveLink} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-green-700 underline flex-shrink-0">Test Link</a>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5">
                  <p className="text-[11px] font-semibold text-amber-800">Paste your Google review link into the message</p>
                  {(link || savedLink) && <button onClick={() => insertToken((template && !/\s$/.test(template) ? ' ' : '') + (link || savedLink))} className="text-[11px] font-semibold text-amber-800 underline flex-shrink-0">Add It For Me</button>}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-gray-500">Preview for {firstNameFrom(previewName) || 'a contact'}</label>
                <span className={'text-[11px] font-semibold px-2 py-0.5 rounded-full ' + (segments > 2 ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-500')}>{preview.length} chars · {segments} SMS</span>
              </div>
              <div className="bg-[#F5F6F8] rounded-2xl rounded-bl-md p-3 text-sm text-gray-800 whitespace-pre-wrap break-words">{preview}</div>
              <p className="mt-1.5 text-[11px] text-gray-400 [text-wrap:pretty]">Everyone gets their own google-review link that goes straight to your Google review page, so you can see who opened it. In the text it shows a Google review preview.</p>
            </div>

            {/* Reminder */}
            <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-3 space-y-3">
              <button type="button" onClick={() => setReminderOn(v => !v)} className="w-full flex items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-gray-900">Remind If They Don{"'"}t Open It</span>
                  <span className="block text-[11px] text-gray-500 mt-0.5">One reminder only. Skipped if they open the link, text back, or you mark them Reviewed.</span>
                </span>
                <span className={'relative w-11 h-6 rounded-full flex-shrink-0 transition-colors ' + (reminderOn ? 'bg-[#115997]' : 'bg-gray-300')}>
                  <span className={'absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ' + (reminderOn ? 'left-[22px]' : 'left-0.5')} />
                </span>
              </button>
              {reminderOn && (
                <>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1.5">Send It After</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {REMINDER_DAYS.map(dd => (
                        <button key={dd} type="button" onClick={() => setReminderDays(dd)} className={'py-2 rounded-lg text-xs font-semibold transition-all ' + (reminderDays === dd ? 'bg-[#115997] text-white shadow-sm shadow-[#115997]/20' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50')}>{dd} Days</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-gray-500">Reminder Text</label>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setReminderTemplate(t => t + (t && !/\s$/.test(t) ? ' ' : '') + '{first_name}')} className="px-2 py-1 text-[11px] font-semibold rounded-md bg-purple-50 text-purple-700 hover:bg-purple-100">+ First Name</button>
                        {!/\{link\}/i.test(reminderTemplate) && <button type="button" onClick={() => setReminderTemplate(t => t + (t && !/\s$/.test(t) ? ' ' : '') + '{link}')} className="px-2 py-1 text-[11px] font-semibold rounded-md bg-sky-50 text-sky-700 hover:bg-sky-100">+ Review Link</button>}
                      </div>
                    </div>
                    <textarea value={reminderTemplate} onChange={(e) => setReminderTemplate(e.target.value)} rows={4} style={{ fontSize: '16px' }} className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none resize-none" />
                    {!reminderValid && <p className="mt-1 text-[11px] font-semibold text-amber-700">Add the review link to the reminder</p>}
                    <div className="mt-2 bg-white border border-gray-100 rounded-2xl rounded-bl-md p-3 text-sm text-gray-800 whitespace-pre-wrap break-words">{reminderPreview}</div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Contacts */}
        <div className="lg:col-span-3 order-first lg:order-none bg-white rounded-xl shadow-sm border border-gray-100 animate-[fadeUp_0.45s_ease-out]">
          <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-gray-100 space-y-3">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {FILTERS.map(f => (
                <button key={f.key} onClick={() => setFilter(f.key)} className={'px-2 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ' + (filter === f.key ? 'bg-[#115997] text-white shadow-sm shadow-[#115997]/20' : 'bg-gray-50 text-gray-500 hover:bg-gray-100')}>
                  <span className="whitespace-nowrap">{f.label}</span><span className={'block sm:inline sm:ml-1 text-[11px] sm:text-sm ' + (filter === f.key ? 'text-white/70' : 'text-gray-400')}>{counts[f.key]}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, email..." style={{ fontSize: '16px' }} className="w-full pl-9 pr-3 py-2 bg-[#F5F6F8] border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-[#115997]/20 focus:border-[#115997] outline-none" />
              </div>
              <button onClick={() => { setCustomersOnly(!customersOnly); setSelected(new Set()) }} className={'px-3 py-2 text-xs font-semibold rounded-lg border flex-shrink-0 transition-colors ' + (customersOnly ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                {customersOnly ? `Past Customers (${customerCount})` : 'Everyone'}
              </button>
              <button onClick={selected.size ? clearSelection : selectAllVisible} disabled={!selected.size && sendableVisible.length === 0} className="px-3 py-2 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 flex-shrink-0">
                {selected.size ? `Clear (${selected.size})` : `Select All ${sendableVisible.length}`}
              </button>
            </div>
            {duplicatesHidden > 0 && <p className="text-[11px] text-gray-400">{duplicatesHidden} duplicate record{duplicatesHidden === 1 ? '' : 's'} with the same phone number shown once, so nobody gets two texts</p>}
          </div>

          {visible.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-gray-400 text-sm">{search ? 'No contacts match' : filter === 'not_asked' ? 'Everyone with a phone number has been asked' : 'Nothing here yet'}</p>
              <button onClick={() => setShowImport(true)} className="mt-3 text-sm text-[#115997] font-semibold hover:underline">Import an Excel sheet of contacts</button>
            </div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-[70vh] overflow-y-auto">
              {visible.map(r => {
                const checked = selected.has(r.id)
                const src = SOURCE_STYLE[r.source] || { label: r.source || 'Other', cls: 'bg-gray-100 text-gray-600' }
                const statusLabel = r.reviewStatus === 'sent' ? `Asked ${fmtDate(r.lastRequest.created_at)}` : r.reviewStatus === 'failed' ? `Failed ${fmtDate(r.lastRequest.created_at)}` : r.reviewStatus === 'no_phone' ? 'No Phone' : 'Not Asked'
                const confirming = confirmingRow === r.id
                return (
                  <div key={r.id} className={'flex items-start gap-3 px-4 sm:px-5 py-3 transition-colors ' + (checked ? 'bg-[#115997]/[0.04]' : 'hover:bg-gray-50/60')}>
                    <button onClick={() => r.key && toggle(r.id)} disabled={!r.key} className="pt-0.5 disabled:opacity-30">
                      <div className={'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ' + (checked ? 'bg-[#115997] border-[#115997]' : 'border-gray-300 bg-white')}>{checked && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}</div>
                    </button>
                    <div role="button" tabIndex={0} onClick={() => r.key && toggle(r.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={'/admin/prospects/' + r.id} onClick={(e) => e.stopPropagation()} className="font-semibold text-sm text-gray-900 hover:text-[#115997]">{r.name || 'No Name'}</Link>
                        <span className={'px-1.5 py-0.5 rounded text-[10px] font-semibold ' + src.cls}>{src.label}</span>
                        {r.isCustomer && r.source !== 'customer_list' && <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700">Past Customer</span>}
                        <span className={'px-1.5 py-0.5 rounded text-[10px] font-semibold ' + STATUS_STYLE[r.reviewStatus]}>{statusLabel}</span>
                        <TrackPills req={r.lastRequest} reminder={r.reminder} />
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{r.key ? formatPhoneDisplay(r.phone) : (r.phone || 'No phone number')}{r.email ? ' · ' + r.email : ''}</p>
                      {r.reviewStatus === 'failed' && r.lastRequest?.error_message && <p className="text-[11px] text-red-600 mt-1">{r.lastRequest.error_message}</p>}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-1.5 flex-shrink-0 items-stretch">
                    {r.reviewStatus === 'sent' && r.lastRequest && (
                      <button onClick={() => markReviewed(r, !r.lastRequest.reviewed_at)} disabled={markingId === r.id} className={'px-3 py-1.5 text-xs font-semibold rounded-lg flex-shrink-0 transition-all disabled:opacity-40 ' + (r.lastRequest.reviewed_at ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-amber-50 text-amber-700 hover:bg-amber-100')}>
                        {markingId === r.id ? 'Saving...' : r.lastRequest.reviewed_at ? 'Reviewed' : 'Mark Reviewed'}
                      </button>
                    )}
                    {r.key && r.reviewStatus !== 'not_asked' && (
                      <Link href={`/admin/messaging?to=%2B1${r.key}&name=${encodeURIComponent(r.name || '')}`} className="px-3 py-1.5 text-xs font-semibold rounded-lg flex-shrink-0 bg-gray-50 text-gray-600 hover:bg-gray-100 text-center">Texts</Link>
                    )}
                    {r.key && (
                      <button onClick={() => sendOne(r)} disabled={rowSending === r.id || !!progress || !templateValid || !reminderValid} className={'px-3 py-1.5 text-xs font-semibold rounded-lg flex-shrink-0 transition-all disabled:opacity-40 ' + (confirming ? 'bg-green-600 text-white' : 'bg-[#115997]/[0.06] text-[#115997] hover:bg-[#115997]/[0.12]')}>
                        {rowSending === r.id ? 'Sending...' : confirming ? 'Tap To Confirm' : r.reviewStatus === 'sent' ? 'Resend' : r.reviewStatus === 'failed' ? 'Retry' : 'Send'}
                      </button>
                    )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bulk send bar */}
      {(selected.size > 0 || progress) && (
        <div className="fixed bottom-0 left-0 right-0 lg:left-[220px] z-40 px-4 pb-4 pt-2" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-xl border border-gray-200 p-3">
            {progress ? (
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-600 mb-1.5">
                    <span>Sending {progress.done} of {progress.total}</span>
                    <span className="text-green-600">{progress.sent} sent{progress.failed ? <span className="text-red-600"> · {progress.failed} failed</span> : null}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#115997] transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></div>
                </div>
                <button onClick={() => { stopRef.current = true }} className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 rounded-lg flex-shrink-0">Stop</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button onClick={clearSelection} className="px-4 py-3 text-sm font-semibold text-gray-600 bg-gray-100 rounded-xl">Clear</button>
                <button onClick={() => setShowConfirm(true)} disabled={!templateValid} className="flex-1 py-3 text-sm font-semibold text-white bg-[#115997] rounded-xl hover:bg-[#0d4a7a] disabled:opacity-40 flex items-center justify-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                  Send Review Text To {selected.size} {selected.size === 1 ? 'Contact' : 'Contacts'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowConfirm(false)}>
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[85vh] overflow-y-auto animate-[fadeUp_0.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 [text-wrap:balance]">Send {selected.size} Review {selected.size === 1 ? 'Text' : 'Texts'}?</h3>
              <p className="text-xs text-gray-500 mt-1">Each contact gets their own text with their first name.</p>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs font-semibold text-gray-500">Example for {firstNameFrom(selectedRows[0]?.name) || 'a contact'}</p>
              <div className="bg-[#F5F6F8] rounded-2xl rounded-bl-md p-3 text-sm text-gray-800 whitespace-pre-wrap break-words">{personalizeMessage(template, { name: selectedRows[0]?.name, link: effectiveLink })}</div>
              {selectedAlreadyAsked > 0 && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-2.5">{selectedAlreadyAsked} of these already got a review text and will be skipped. Use Resend on their row to text them again.</p>}
              {templateDirty && <p className="text-xs text-gray-500">Your message changes will be saved first.</p>}
            </div>
            <div className="p-5 border-t border-gray-100 grid grid-cols-2 gap-3">
              <button onClick={() => setShowConfirm(false)} className="py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200">Cancel</button>
              <button onClick={runBulkSend} className="py-3 bg-[#115997] text-white rounded-xl font-semibold hover:bg-[#0d4a7a]">Send Now</button>
            </div>
          </div>
        </div>
      )}

      <ProspectCSVImport isOpen={showImport} onClose={() => setShowImport(false)} onImportComplete={() => { setFilter('not_asked'); fetchAll() }} initialSource="customer_list" />
    </div>
  )
}
