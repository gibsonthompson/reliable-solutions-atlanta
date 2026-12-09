'use client'

import { useState, useRef, useEffect } from 'react'

// Custom dropdown used in place of native <select> so no OS picker ever shows.
// options: [{ value, label }]
export default function ThemedSelect({ value, onChange, options, placeholder = 'Select...', className = '', size = 'md', buttonClassName = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const selected = options.find(o => o.value === value)
  const pad = size === 'sm' ? 'px-3 py-2' : 'px-3 py-2.5'

  return (
    <div ref={ref} className={'relative ' + className}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={buttonClassName ? `w-full flex items-center justify-between gap-2 text-left transition-all outline-none ${buttonClassName} ${open ? 'ring-2 ring-[#84d2f2]' : ''}` : `w-full ${pad} flex items-center justify-between gap-2 bg-white border rounded-lg text-sm text-left transition-all outline-none ${open ? 'border-[#115997] ring-2 ring-[#115997]/20' : 'border-gray-200 hover:border-gray-300'}`}
      >
        <span className={'truncate ' + (selected ? 'text-gray-800' : 'text-gray-400')}>{selected ? selected.label : placeholder}</span>
        <svg className={'w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ' + (open ? 'rotate-180' : '')} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto p-1">
          {options.map(o => (
            <button
              key={String(o.value)}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false) }}
              className={'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between gap-2 ' + (o.value === value ? 'bg-[#115997]/[0.08] text-[#115997] font-semibold' : 'text-gray-700 hover:bg-gray-50')}
            >
              <span className="truncate">{o.label}</span>
              {o.value === value && <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
