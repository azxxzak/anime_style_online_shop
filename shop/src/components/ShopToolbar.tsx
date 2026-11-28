'use client'

import { useRouter } from 'next/navigation'
import React, { useId, useRef, useState } from 'react'

export const SORTS = [
  { value: '', label: 'Шинэ нь эхэндээ' },
  { value: 'price-asc', label: 'Хямд нь эхэндээ' },
  { value: 'price-desc', label: 'Үнэтэй нь эхэндээ' },
] as const

type Props = {
  category?: string
  q?: string
  sort?: string
  audience?: string
  franchise?: string
  franchises: string[]
  showAudience: boolean
}

/**
 * Хайлт + шүүлтүүр + эрэмбэ. Энгийн GET form тул JS-гүй ч ажиллана.
 * Утсан дээр шүүлтүүр, эрэмбийг "Шүүлтүүр" товчны ард нууна. Компьютер дээр үргэлж харагдана.
 */
export function ShopToolbar(props: Props) {
  const form = useRef<HTMLFormElement>(null)
  const panelId = useId()
  const activeCount = [props.audience, props.franchise, props.sort].filter(Boolean).length
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const submit = () => form.current?.requestSubmit()
  // Хоосон утгуудыг URL-д оруулахгүй (?q=&sort= биш, цэвэр холбоос)
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const qs = new URLSearchParams()
    for (const [k, v] of new FormData(e.currentTarget)) {
      const val = String(v).trim()
      if (val) qs.set(k, val)
    }
    const s = qs.toString()
    router.push(s ? `/?${s}` : '/', { scroll: false })
  }

  return (
    <form ref={form} className="toolbar" action="/" method="get" role="search" onSubmit={onSubmit}>
      {props.category && <input type="hidden" name="category" value={props.category} />}

      <div className="toolbar-search">
        {/* sakuga-input-ийн жинхэнэ input нь shadow DOM дотор тул Enter дарахад form өөрөө илгээгдэхгүй.
            Enter-ийг энд барьж илгээнэ. Утга нь name="q"-ээр form-д ордог (form-associated). */}
        <sakuga-input
          type="search"
          name="q"
          value={props.q ?? ''}
          label="Бараа хайх"
          placeholder="Gojo, hoodie…"
          onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
        />
        <button type="submit" className="icon-btn solid toolbar-submit" aria-label="Хайх">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
            <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <button
        type="button"
        className="icon-btn toolbar-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={activeCount > 0 ? `Шүүлтүүр, ${activeCount} сонгосон` : 'Шүүлтүүр'}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="15" cy="7" r="2.4" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <circle cx="9" cy="17" r="2.4" fill="none" stroke="currentColor" strokeWidth="2.6" />
        </svg>
        {activeCount > 0 && <span className="toolbar-badge">{activeCount}</span>}
      </button>

      <div id={panelId} className={open ? 'toolbar-panel open' : 'toolbar-panel'}>
        {props.showAudience && (
          <label className="toolbar-field">
            <span>Хэнд</span>
            <select name="audience" defaultValue={props.audience ?? ''} onChange={submit}>
              <option value="">Бүгд</option>
              <option value="men">Эрэгтэй</option>
              <option value="women">Эмэгтэй</option>
            </select>
          </label>
        )}
        {props.franchises.length > 0 && (
          <label className="toolbar-field">
            <span>Анимэ</span>
            <select name="franchise" defaultValue={props.franchise ?? ''} onChange={submit}>
              <option value="">Бүх анимэ</option>
              {props.franchises.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="toolbar-field wide">
          <span>Эрэмбэ</span>
          <select name="sort" defaultValue={props.sort ?? ''} onChange={submit}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <noscript>
          <button type="submit">Шүүх</button>
        </noscript>
      </div>
    </form>
  )
}
