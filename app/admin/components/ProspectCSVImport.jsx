'use client'

import { useState, useRef, useCallback } from 'react'
import ThemedSelect from './ThemedSelect'

const PROSPECT_FIELDS = [
  { key: 'name', label: 'Name', required: true },
  { key: 'email', label: 'Email', required: false },
  { key: 'phone', label: 'Phone', required: false },
  { key: 'brokerage', label: 'Company', required: false },
  { key: 'area', label: 'Service / Area', required: false },
  { key: 'address', label: 'Address', required: false },
  { key: 'notes', label: 'Notes', required: false },
]

const SOURCE_OPTIONS = [
  { value: 'customer_list', label: 'Past Customers' },
  { value: 'csv_import', label: 'File Import' },
  { value: 'meta_ads', label: 'Meta Ads' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'google', label: 'Google Search' },
  { value: 'referral', label: 'Referral' },
  { value: 'website', label: 'Website' },
  { value: 'other', label: 'Other' },
]

const AUTO_MAP = {
  'name': 'name',
  'full name': 'name',
  'full_name': 'name',
  'contact name': 'name',
  'contact_name': 'name',
  'customer': 'name',
  'customer name': 'name',
  'customer_name': 'name',
  'client': 'name',
  'client name': 'name',
  'homeowner': 'name',
  'homeowner name': 'name',
  'agent name': 'name',
  'agent': 'name',
  'first name': '_first_name',
  'first_name': '_first_name',
  'firstname': '_first_name',
  'first': '_first_name',
  'last name': '_last_name',
  'last_name': '_last_name',
  'lastname': '_last_name',
  'last': '_last_name',
  'email': 'email',
  'email address': 'email',
  'email_address': 'email',
  'e-mail': 'email',
  'work email': 'email',
  'business email': 'email',
  'primary email': 'email',
  'phone': 'phone',
  'phone number': 'phone',
  'phone_number': 'phone',
  'mobile': 'phone',
  'mobile phone': 'phone',
  'cell': 'phone',
  'cell phone': 'phone',
  'primary phone': 'phone',
  'home phone': 'phone',
  'phone 1': 'phone',
  'telephone': 'phone',
  'work phone': 'phone',
  'office phone': 'phone',
  'direct phone': 'phone',
  'brokerage': 'brokerage',
  'company': 'brokerage',
  'company name': 'brokerage',
  'company_name': 'brokerage',
  'office': 'brokerage',
  'office name': 'brokerage',
  'firm': 'brokerage',
  'firm name': 'brokerage',
  'organization': 'brokerage',
  'broker': 'brokerage',
  'broker name': 'brokerage',
  'area': 'area',
  'address': 'address',
  'street address': 'address',
  'street': 'address',
  'property address': 'address',
  'job address': 'address',
  'home address': 'address',
  'mailing address': 'address',
  'service address': 'address',
  'market': 'area',
  'city': 'area',
  'location': 'area',
  'region': 'area',
  'territory': 'area',
  'zip': 'area',
  'zip code': 'area',
  'neighborhood': 'area',
  'notes': 'notes',
  'note': 'notes',
  'comments': 'notes',
  'description': 'notes',
  'bio': 'notes',
  'about': 'notes',
  // Meta ads specific
  'what_services_do_you_need?': 'area',
  'what services do you need?': 'area',
  'what_services_do_you_need': 'area',
  'service': 'area',
  'services': 'area',
  'campaign_name': 'notes',
  'ad_name': 'notes',
}

const IGNORED_HEADERS = new Set([
  'company name for emails',
  'primary email catch-all status',
  'primary email catch all status',
  'primary email last verified at',
  'primary email status',
  'email status',
  'email confidence',
  'email verified',
  'email deliverability',
  'catch-all status',
  'seniority',
  'departments',
  'sub departments',
  'contact owner',
  'account owner',
  'apollo contact id',
  'apollo account id',
  'person id',
  'contact id',
  'account id',
  'organization id',
  'facebook url',
  'twitter url',
  'instagram url',
  'youtube url',
  'logo url',
  'photo url',
  'alexa ranking',
  'founded year',
  'total funding',
  'latest funding',
  'last raised at',
  'seo description',
  'technologies',
  'keywords',
  'tags',
  'lists',
  'stage',
  // Meta ads noise
  'id',
  'created_time',
  'ad_id',
  'adset_id',
  'adset_name',
  'campaign_id',
  'form_id',
  'form_name',
  'is_organic',
  'platform',
  'lead_status',
])

function fuzzyMatch(header) {
  const lower = header.toLowerCase().trim()
  if (IGNORED_HEADERS.has(lower)) return '_skip'
  if (AUTO_MAP[lower]) return AUTO_MAP[lower]
  if ((lower.includes('company') || lower.includes('name for')) && lower.includes('email')) return '_skip'
  if (lower.includes('first name') || lower.includes('firstname') || lower === 'first_name') return '_first_name'
  if (lower.includes('last name') || lower.includes('lastname') || lower === 'last_name') return '_last_name'
  if (lower.includes('company') || lower.includes('brokerage') || lower.includes('office') || lower.includes('firm')) return 'brokerage'
  if (lower.includes('service')) return 'area'
  if (lower.includes('email')) return 'email'
  if (lower.includes('phone') || lower.includes('mobile') || lower.includes('cell')) return 'phone'
  if (lower.includes('address') || lower.includes('street')) return 'address'
  if (lower.includes('area') || lower.includes('market') || lower.includes('city') || lower.includes('region')) return 'area'
  if (lower.includes('campaign') || lower.includes('ad_name') || lower.includes('ad name')) return 'notes'
  return null
}

function cleanPhone(phone) {
  if (!phone) return ''
  // Strip Meta's p: prefix
  let cleaned = phone.replace(/^p:/i, '').trim()
  // Strip + prefix
  cleaned = cleaned.replace(/^\+/, '')
  // Get just digits
  const digits = cleaned.replace(/\D/g, '')
  // If 11 digits starting with 1, strip the 1
  if (digits.length === 11 && digits[0] === '1') return digits.slice(1)
  if (digits.length === 10) return digits
  return digits
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/)[0] || ''
  const tabs = (firstLine.match(/\t/g) || []).length
  const commas = (firstLine.match(/,/g) || []).length
  return tabs > commas ? '\t' : ','
}

function parseCSV(text, delimiter) {
  const lines = text.split(/\r?\n/).filter(line => line.trim())
  if (lines.length < 2) return { headers: [], rows: [] }

  const headers = delimiter === '\t'
    ? lines[0].split('\t').map(h => h.replace(/^"|"$/g, '').trim())
    : parseCSVLine(lines[0])

  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const values = delimiter === '\t'
      ? lines[i].split('\t').map(v => v.replace(/^"|"$/g, '').trim())
      : parseCSVLine(lines[i])
    if (values.length === 0 || values.every(v => !v.trim())) continue
    const row = {}
    headers.forEach((header, idx) => { row[header] = values[idx] || '' })
    rows.push(row)
  }
  return { headers, rows }
}

function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    const next = line[i + 1]
    if (inQuotes) {
      if (char === '"' && next === '"') { current += '"'; i++ }
      else if (char === '"') { inQuotes = false }
      else { current += char }
    } else {
      if (char === '"') { inQuotes = true }
      else if (char === ',') { result.push(current.trim()); current = '' }
      else { current += char }
    }
  }
  result.push(current.trim())
  return result
}

function isMetaCSV(headers) {
  const lower = new Set(headers.map(h => h.toLowerCase().trim()))
  return lower.has('ad_id') || lower.has('campaign_id') || lower.has('platform') || lower.has('form_id') || lower.has('lead_status')
}

export default function ProspectCSVImport({ isOpen, onClose, onImportComplete, initialSource = 'csv_import' }) {
  const fileInputRef = useRef(null)
  const [step, setStep] = useState('upload')
  const [fileName, setFileName] = useState('')
  const [csvHeaders, setCsvHeaders] = useState([])
  const [csvRows, setCsvRows] = useState([])
  const [columnMapping, setColumnMapping] = useState({})
  const [defaultSource, setDefaultSource] = useState(initialSource)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [firstNameCol, setFirstNameCol] = useState(null)
  const [lastNameCol, setLastNameCol] = useState(null)
  const [isMeta, setIsMeta] = useState(false)
  // Duplicate handling: 'update' fills in and updates existing contacts with
  // the sheet's info, 'skip' leaves them alone. preview is the server's dry run.
  const [duplicateMode, setDuplicateMode] = useState('update')
  const [preview, setPreview] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  const reset = () => {
    setStep('upload'); setFileName(''); setCsvHeaders([]); setCsvRows([])
    setColumnMapping({}); setDefaultSource(initialSource); setImporting(false)
    setResult(null); setError(''); setFirstNameCol(null); setLastNameCol(null); setIsMeta(false)
    setDuplicateMode('update'); setPreview(null); setPreviewLoading(false)
  }

  const handleClose = () => { reset(); onClose() }

  const handleFileDrop = useCallback((e) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }, [])

  const processFile = (file) => {
    const isExcel = /\.(xlsx|xls|xlsm)$/i.test(file.name)
    if (!isExcel && !file.name.match(/\.(csv|tsv|txt)$/i)) {
      setError('Please upload an Excel (.xlsx, .xls) or CSV file')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File too large. Maximum 10MB.')
      return
    }
    setError('')
    setFileName(file.name)

    if (isExcel) { processExcel(file); return }

    // Try UTF-16 first (Meta exports), fall back to UTF-8
    const reader = new FileReader()
    reader.onload = (e) => {
      let text = e.target?.result || ''

      // Strip BOM
      if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1)

      // Check if it looks like UTF-16 garbage (null bytes)
      if (text.includes('\u0000')) {
        // Re-read as UTF-16
        const reader16 = new FileReader()
        reader16.onload = (e2) => {
          let text16 = e2.target?.result || ''
          if (text16.charCodeAt(0) === 0xFEFF) text16 = text16.slice(1)
          handleParsedText(text16)
        }
        reader16.readAsText(file, 'UTF-16LE')
        return
      }

      handleParsedText(text)
    }
    reader.readAsText(file, 'UTF-8')
  }

  // Excel: read every sheet, use the one with the most rows, and find the header
  // row (the first row with at least two filled cells, so a title row above the
  // table is skipped). Every value comes back as text, so phone numbers keep
  // their digits instead of turning into numbers.
  const processExcel = async (file) => {
    try {
      const XLSX = await import('xlsx')
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      let grid = []
      for (const sheetName of workbook.SheetNames) {
        const g = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, raw: false, defval: '', blankrows: false })
        if (g.length > grid.length) grid = g
      }
      const filled = (r) => r.filter(c => String(c ?? '').trim()).length
      const headerIdx = grid.findIndex((r, i) => i < 15 && filled(r) >= 2)
      if (headerIdx === -1) { setError('Could not find a header row in that sheet.'); return }

      const seen = {}
      const headers = grid[headerIdx].map((h, i) => {
        let name = String(h ?? '').trim() || `Column ${i + 1}`
        if (seen[name]) { seen[name]++; name = `${name} (${seen[name]})` } else seen[name] = 1
        return name
      })
      const rows = []
      for (const r of grid.slice(headerIdx + 1)) {
        if (!filled(r)) continue
        const row = {}
        headers.forEach((h, i) => { row[h] = String(r[i] ?? '').trim() })
        rows.push(row)
      }
      handleParsedTable(headers, rows)
    } catch (err) {
      console.error('Excel parse failed:', err)
      setError('Could not read that Excel file. Try saving it as .xlsx or CSV and upload again.')
    }
  }

  const handleParsedText = (text) => {
    const delimiter = detectDelimiter(text)
    const { headers, rows } = parseCSV(text, delimiter)
    handleParsedTable(headers, rows)
  }

  const handleParsedTable = (headers, rows) => {
    if (headers.length === 0 || rows.length === 0) {
      setError('Could not parse file. Make sure it has headers and data rows.')
      return
    }

    setCsvHeaders(headers)
    setCsvRows(rows)

    const metaDetected = isMetaCSV(headers)
    setIsMeta(metaDetected)

    // Auto-map
    const mapping = {}
    let fnCol = null, lnCol = null
    const usedFields = new Set()

    headers.forEach(header => {
      const match = fuzzyMatch(header)
      if (!match || match === '_skip') return
      if (match === '_first_name') { fnCol = header }
      else if (match === '_last_name') { lnCol = header }
      else if (!usedFields.has(match)) {
        mapping[match] = header
        usedFields.add(match)
      }
    })

    if (fnCol && !mapping['name']) {
      setFirstNameCol(fnCol)
      setLastNameCol(lnCol)
      mapping['name'] = fnCol
    }

    // Auto-detect source
    if (metaDetected) {
      setDefaultSource('meta_ads')
    }

    setColumnMapping(mapping)
    setStep('map')
  }

  const adminHeaders = () => {
    let id = ''
    try { id = JSON.parse(localStorage.getItem('rsa_admin_user') || '{}').id || '' } catch {}
    return { 'Content-Type': 'application/json', 'x-admin-user-id': id }
  }

  const buildRows = () => csvRows.map(row => {
    const processed = { ...row }
    if (firstNameCol && lastNameCol && columnMapping['name'] === firstNameCol) {
      processed[firstNameCol] = `${row[firstNameCol] || ''} ${row[lastNameCol] || ''}`.trim()
    }
    if (columnMapping['phone'] && processed[columnMapping['phone']]) {
      processed[columnMapping['phone']] = cleanPhone(processed[columnMapping['phone']])
    }
    return processed
  })

  // Ask the server exactly what the import would do (nothing is saved).
  const runPreview = async () => {
    setPreviewLoading(true); setError(''); setPreview(null)
    try {
      const response = await fetch('/api/admin/prospects', {
        method: 'POST', headers: adminHeaders(),
        body: JSON.stringify({ leads: buildRows(), columnMapping, defaultSource, duplicateMode: 'update', dryRun: true }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not check the sheet')
      setPreview(data)
    } catch (err) {
      setError(err.message || 'Could not check the sheet')
    } finally {
      setPreviewLoading(false)
    }
  }

  const goToReview = () => { setStep('review'); runPreview() }

  const handleImport = async () => {
    setImporting(true)
    setError('')
    try {
      const processedRows = csvRows.map(row => {
        const processed = { ...row }
        // Combine first+last name
        if (firstNameCol && lastNameCol && columnMapping['name'] === firstNameCol) {
          processed[firstNameCol] = `${row[firstNameCol] || ''} ${row[lastNameCol] || ''}`.trim()
        }
        // Clean phone numbers (Meta p: prefix, +1, etc)
        if (columnMapping['phone'] && processed[columnMapping['phone']]) {
          processed[columnMapping['phone']] = cleanPhone(processed[columnMapping['phone']])
        }
        return processed
      })

      const response = await fetch('/api/admin/prospects', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          leads: processedRows,
          columnMapping,
          defaultSource,
          duplicateMode,
        }),
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Import failed')

      setResult(data)
      setStep('done')
      onImportComplete()
    } catch (err) {
      setError(err.message || 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  const hasRequired = Boolean(columnMapping['name'])

  const getMappedPreview = (row) => {
    const preview = {}
    for (const [field, col] of Object.entries(columnMapping)) {
      if (col && row[col]) {
        let value = row[col]
        if (field === 'name' && firstNameCol && lastNameCol && col === firstNameCol) {
          value = `${row[firstNameCol] || ''} ${row[lastNameCol] || ''}`.trim()
        }
        if (field === 'phone') value = cleanPhone(value)
        preview[field] = value
      }
    }
    return preview
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white w-full sm:rounded-2xl sm:max-w-2xl sm:mx-4 max-h-[92vh] flex flex-col rounded-t-2xl overflow-hidden">
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#115997]/10 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-[#115997]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-[#273373] text-sm sm:text-base">Import Contacts</h3>
              <p className="text-xs text-gray-500">
                {step === 'upload' && 'Upload an Excel or CSV file'}
                {step === 'map' && `${csvRows.length} rows found${isMeta ? ' (Meta Ads detected)' : ''}, map columns`}
                {step === 'review' && 'Review before importing'}
                {step === 'importing' && 'Importing...'}
                {step === 'done' && 'Import complete'}
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600 p-1">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 rounded-xl p-3 text-sm bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {error}
            </div>
          )}

          {step === 'upload' && (
            <div>
              <div className="rounded-xl p-8 sm:p-12 text-center cursor-pointer border-2 border-dashed border-gray-200 bg-gray-50 hover:bg-gray-100 transition-colors" onDragOver={(e) => e.preventDefault()} onDrop={handleFileDrop} onClick={() => fileInputRef.current?.click()}>
                <svg className="w-10 h-10 text-gray-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                <p className="font-medium text-sm text-gray-700 mb-1">Drop your Excel or CSV file here or click to browse</p>
                <p className="text-xs text-gray-500">Supports .xlsx, .xls, .csv files up to 10MB</p>
              </div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) processFile(f) }} className="hidden" />
              <div className="mt-4 rounded-xl p-4 bg-blue-50 border border-blue-100">
                <p className="text-xs text-gray-700 font-medium mb-1">Supported formats:</p>
                <p className="text-xs text-gray-500">- Meta / Facebook Ads lead exports (auto-detected)</p>
                <p className="text-xs text-gray-500">- LinkedIn, Apollo, or any CRM export</p>
                <p className="text-xs text-gray-500">- Include at minimum: Name and Email or Phone</p>
                <p className="text-xs text-gray-500">- People already in Contacts (same phone or email) are matched, and you choose whether the sheet updates them</p>
              </div>
            </div>
          )}

          {step === 'map' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-800">Map your columns</p>
                <div className="flex items-center gap-2">
                  {isMeta && <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold">Meta Ads</span>}
                  <span className="text-xs px-2 py-1 rounded-full bg-[#115997]/10 text-[#115997] font-medium">{csvRows.length} rows</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1.5">Lead Source</label>
                <ThemedSelect value={defaultSource} onChange={setDefaultSource} options={SOURCE_OPTIONS} />
              </div>

              <div className="space-y-2">
                {PROSPECT_FIELDS.map(field => (
                  <div key={field.key} className="flex items-center gap-3 rounded-lg p-3 bg-gray-50 border border-gray-200">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800">{field.label}{field.required && <span className="text-red-500"> *</span>}</p>
                    </div>
                    <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    <ThemedSelect
                      className="flex-1 min-w-0"
                      size="sm"
                      value={columnMapping[field.key] || ''}
                      onChange={(v) => setColumnMapping(prev => ({ ...prev, [field.key]: v }))}
                      options={[{ value: '', label: 'Skip' }, ...csvHeaders.filter(h => !IGNORED_HEADERS.has(h.toLowerCase().trim())).map(h => ({ value: h, label: h }))]}
                    />
                  </div>
                ))}
              </div>

              {firstNameCol && lastNameCol && columnMapping['name'] === firstNameCol && (
                <div className="rounded-lg p-3 bg-blue-50 border border-blue-200 flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <p className="text-xs text-blue-700">First + Last Name will be combined into Name</p>
                </div>
              )}

              {isMeta && (
                <div className="rounded-lg p-3 bg-blue-50 border border-blue-200 flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <p className="text-xs text-blue-700">Meta Ads format detected, phone numbers will be cleaned automatically</p>
                </div>
              )}

              {!hasRequired && (
                <div className="rounded-lg p-3 bg-amber-50 border border-amber-200 flex items-center gap-2">
                  <svg className="w-4 h-4 text-amber-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.072 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                  <p className="text-xs text-amber-700">Map the Name column to continue</p>
                </div>
              )}
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              <p className="text-sm font-medium text-gray-800">Preview (first 5 rows)</p>
              <div className="space-y-2">
                {csvRows.slice(0, 5).map((row, idx) => {
                  const preview = getMappedPreview(row)
                  return (
                    <div key={idx} className="rounded-lg p-3 bg-gray-50 border border-gray-200">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium px-1.5 py-0.5 rounded bg-[#115997]/10 text-[#115997]">{idx + 1}</span>
                        <p className="text-sm font-medium text-gray-900 truncate">{preview.name || 'Unnamed'}</p>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        {preview.email && <span>{preview.email}</span>}
                        {preview.phone && <span>{preview.phone}</span>}
                        {preview.brokerage && <span>{preview.brokerage}</span>}
                        {preview.area && <span>{preview.area}</span>}
                        {preview.address && <span>{preview.address}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
              {csvRows.length > 5 && <p className="text-xs text-center text-gray-400">...and {csvRows.length - 5} more rows</p>}

              {previewLoading && (
                <div className="rounded-xl p-4 bg-gray-50 border border-gray-200 flex items-center gap-3">
                  <div className="w-5 h-5 border-[3px] border-[#115997] border-t-transparent rounded-full animate-spin" />
                  <p className="text-sm text-gray-600">Checking the sheet against your contacts...</p>
                </div>
              )}

              {preview && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl p-3 bg-green-50 border border-green-100">
                      <p className="text-xl font-bold text-green-700">{preview.new_count}</p>
                      <p className="text-[11px] font-semibold text-green-700/80">New Contacts</p>
                    </div>
                    <div className="rounded-xl p-3 bg-amber-50 border border-amber-100">
                      <p className="text-xl font-bold text-amber-700">{preview.update_count}</p>
                      <p className="text-[11px] font-semibold text-amber-700/80">Already In Contacts, Sheet Has More</p>
                    </div>
                    <div className="rounded-xl p-3 bg-gray-50 border border-gray-200">
                      <p className="text-xl font-bold text-gray-700">{preview.unchanged}</p>
                      <p className="text-[11px] font-semibold text-gray-500">Already In Contacts, Nothing New</p>
                    </div>
                    <div className="rounded-xl p-3 bg-sky-50 border border-sky-100">
                      <p className="text-xl font-bold text-sky-700">{preview.sheet_repeats}</p>
                      <p className="text-[11px] font-semibold text-sky-700/80">Repeats In The Sheet, Combined</p>
                    </div>
                  </div>

                  {preview.update_count > 0 && (
                    <div className="rounded-xl border border-gray-200 p-3 space-y-3">
                      <p className="text-sm font-semibold text-gray-800">For contacts already in your list:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button onClick={() => setDuplicateMode('update')} className={'text-left rounded-xl border-2 p-3 transition-all ' + (duplicateMode === 'update' ? 'border-[#115997] bg-[#115997]/[0.04]' : 'border-gray-200 hover:border-gray-300')}>
                          <p className="text-sm font-bold text-gray-900">Update Them With The Sheet&apos;s Info</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">Filled cells win, blank cells never erase anything, and replaced values are kept in their notes.</p>
                        </button>
                        <button onClick={() => setDuplicateMode('skip')} className={'text-left rounded-xl border-2 p-3 transition-all ' + (duplicateMode === 'skip' ? 'border-[#115997] bg-[#115997]/[0.04]' : 'border-gray-200 hover:border-gray-300')}>
                          <p className="text-sm font-bold text-gray-900">Leave Them As They Are</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">Only new people are added. Existing contacts are not touched.</p>
                        </button>
                      </div>
                      {duplicateMode === 'update' && (
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                          {preview.updates.map((u, i) => (
                            <div key={i} className="rounded-lg bg-gray-50 border border-gray-100 p-2.5">
                              <p className="text-sm font-semibold text-gray-800">{u.name}{u.records > 1 && <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700">{u.records} records</span>}</p>
                              <div className="mt-1.5 space-y-1">
                                {u.changes.map((c, j) => (
                                  <div key={j} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-semibold px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-600">{c.field}</span>
                                    {c.from && <span className="text-gray-400 line-through break-all">{c.from}</span>}
                                    <span className="text-gray-800 font-medium break-all">{c.from ? 'now ' : 'adds '}{c.to}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                          {preview.update_count > preview.updates.length && <p className="text-[11px] text-gray-400 text-center">...and {preview.update_count - preview.updates.length} more</p>}
                        </div>
                      )}
                    </div>
                  )}

                  {preview.errors && preview.errors.length > 0 && (
                    <div className="rounded-xl p-3 bg-red-50 border border-red-100">
                      <p className="text-xs font-semibold text-red-700">{preview.errors.length} row{preview.errors.length === 1 ? '' : 's'} will be skipped</p>
                      <p className="text-[11px] text-red-600 mt-0.5">{preview.errors.slice(0, 8).map(e => `Row ${e.row}: ${e.error}`).join(', ')}{preview.errors.length > 8 ? ', ...' : ''}</p>
                    </div>
                  )}
                  <p className="text-xs text-gray-500">Source for new contacts: {SOURCE_OPTIONS.find(s => s.value === defaultSource)?.label}{defaultSource === 'customer_list' ? '. Everyone on this sheet is marked as a past customer.' : ''}</p>
                </>
              )}
            </div>
          )}

          {step === 'importing' && (
            <div className="py-12 text-center">
              <div className="w-10 h-10 border-4 border-[#115997] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="font-medium text-gray-800">Saving contacts...</p>
              <p className="text-sm text-gray-500 mt-1">This may take a moment</p>
            </div>
          )}

          {step === 'done' && result && (
            <div className="py-8 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              </div>
              <p className="text-lg font-semibold text-gray-800 mb-1">{result.imported} new contact{result.imported !== 1 ? 's' : ''} added</p>
              {result.updated > 0 && <p className="text-sm text-amber-700">{result.updated} existing contact{result.updated !== 1 ? 's' : ''} updated with the sheet&apos;s info</p>}
              {result.unchanged > 0 && <p className="text-sm text-gray-500">{result.unchanged} already up to date</p>}
              {result.skipped > 0 && <p className="text-sm text-gray-500">{result.skipped} already in contacts, left as they were</p>}
              {result.errors && result.errors.length > 0 && <p className="text-sm text-red-600 mt-1">{result.errors.length} row{result.errors.length !== 1 ? 's' : ''} could not be saved</p>}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-100 flex items-center gap-2" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          {step === 'upload' && <button onClick={handleClose} className="flex-1 px-4 py-3 sm:py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl">Cancel</button>}
          {step === 'map' && (
            <>
              <button onClick={() => { setStep('upload'); reset() }} className="flex-1 px-4 py-3 sm:py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl">Back</button>
              <button onClick={goToReview} disabled={!hasRequired} className="flex-[1.3] px-4 py-3 sm:py-2.5 text-sm font-medium text-white bg-[#115997] rounded-xl disabled:opacity-40 flex items-center justify-center gap-2">Review <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>
            </>
          )}
          {step === 'review' && (
            <>
              <button onClick={() => setStep('map')} className="flex-1 px-4 py-3 sm:py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl">Back</button>
              <button onClick={() => { setStep('importing'); handleImport() }} disabled={importing || previewLoading || !preview} className="flex-[1.3] px-4 py-3 sm:py-2.5 text-sm font-medium text-white bg-[#115997] rounded-xl disabled:opacity-50 flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                {!preview ? 'Import' : duplicateMode === 'update' && preview.update_count > 0 ? `Add ${preview.new_count}, Update ${preview.update_count}` : `Add ${preview.new_count} Contact${preview.new_count === 1 ? '' : 's'}`}
              </button>
            </>
          )}
          {step === 'done' && <button onClick={handleClose} className="flex-1 px-4 py-3 sm:py-2.5 text-sm font-medium text-white bg-[#115997] rounded-xl">Done</button>}
        </div>
      </div>
    </div>
  )
}