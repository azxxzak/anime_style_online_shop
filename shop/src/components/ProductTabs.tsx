'use client'

import React, { useEffect, useRef, useState } from 'react'

type Tab = { key: string; label: string; content: React.ReactNode }

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * <sakuga-tabs> зөвхөн tab-уудыг зурна. change эвентийг (detail.index) сонсож, харгалзах хэсгийг энд харуулна.
 * Tab нэг л байвал tab-гүйгээр шууд харуулна.
 */
export function ProductTabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  const el = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const node = el.current
    if (!node) return
    const onChange = (e: Event) => {
      const d = (e as CustomEvent<{ index?: number }>).detail
      const i = typeof d?.index === 'number' ? d.index : Number((node as HTMLElement & { selected?: number }).selected ?? 0)
      setIndex(i)
    }
    node.addEventListener('change', onChange)
    return () => node.removeEventListener('change', onChange)
  }, [])

  if (tabs.length === 0) return null
  if (tabs.length === 1) return <div className="ptab-panel single">{tabs[0].content}</div>

  return (
    <div className="ptabs">
      {/* <option>-уудыг React-аар биш HTML-ээр өгнө: React <option>-ийг <select>-ээс гадна зөвшөөрдөггүй */}
      <sakuga-tabs
        ref={el as React.Ref<HTMLElement>}
        label={label}
        dangerouslySetInnerHTML={{
          __html: tabs.map((t) => `<option value="${esc(t.key)}">${esc(t.label)}</option>`).join(''),
        }}
      />
      {tabs.map((t, i) => (
        <section key={t.key} className="ptab-panel" aria-label={t.label} hidden={i !== index}>
          {t.content}
        </section>
      ))}
    </div>
  )
}
