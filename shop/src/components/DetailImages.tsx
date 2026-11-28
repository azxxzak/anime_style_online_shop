'use client'

import React, { useState } from 'react'

type Img = { id: number | string; url: string; alt: string }

const PREVIEW = 2

/** Taobao-гийн урт дэлгэрэнгүй зургууд: эхний 2-ыг харуулж, үлдсэнийг товчоор нээнэ */
export function DetailImages({ images }: { images: Img[] }) {
  const [open, setOpen] = useState(false)
  if (images.length === 0) return null
  const shown = open ? images : images.slice(0, PREVIEW)
  const rest = images.length - PREVIEW

  return (
    <section className="details-block" aria-labelledby="details-title">
      <h2 id="details-title">Материал, дэлгэрэнгүй</h2>
      <div className={open || rest <= 0 ? 'details-images' : 'details-images collapsed'}>
        {shown.map((m) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m.id} src={m.url} alt={m.alt} loading="lazy" />
        ))}
      </div>
      {rest > 0 && (
        <button
          type="button"
          className="details-toggle"
          aria-expanded={open}
          onClick={() => {
            // Хураахад хэсгийн эхэнд буцаана, эс бөгөөс хэрэглэгч хуудасны доод хэсэгт төөрнө
            if (open) document.getElementById('details-title')?.scrollIntoView({ block: 'start' })
            setOpen((o) => !o)
          }}
        >
          {open ? 'Хураах' : `Бүгдийг харах (${images.length} зураг)`}
        </button>
      )}
    </section>
  )
}
