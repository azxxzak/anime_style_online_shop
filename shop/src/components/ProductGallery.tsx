'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'

import { useProductImageSync } from './ProductImageSync'

type Img = { id: number | string; url: string; alt: string }

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Нэг том зураг + жижиг зургийн мөр. Утсан дээр хуруугаар гүйлгэнэ (scroll-snap),
 * компьютер дээр сум товч, гарын ← → товч, жижиг зураг дээр дарж шилжинэ.
 */
export function ProductGallery({ images }: { images: Img[] }) {
  const track = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const count = images.length

  const go = useCallback(
    (i: number) => {
      const el = track.current
      if (!el) return
      const next = Math.max(0, Math.min(count - 1, i))
      const current = Math.round(el.scrollLeft / el.clientWidth)
      // Зэргэлдээ зураг руу зөөлөн, хол зураг руу (жижиг зураг дээр дарахад) шууд шилжинэ
      const smooth = Math.abs(next - current) <= 1 && !reducedMotion()
      el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
    },
    [count],
  )

  // Гүйлгэх үед аль зураг харагдаж байгааг тодорхойлно
  useEffect(() => {
    const el = track.current
    if (!el) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setIndex(Math.round(el.scrollLeft / el.clientWidth)))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  // Идэвхтэй жижиг зургийг харагдах хэсэгт байлгана. scrollIntoView ашиглахгүй:
  // Chrome-д энэ нь том зургийн smooth гүйлгээг тасалдуулдаг. Зөвхөн жижиг зургийн мөрийг шууд гүйлгэнэ.
  useEffect(() => {
    const c = thumbs.current
    const t = c?.children[index] as HTMLElement | undefined
    if (!c || !t) return
    const left = t.offsetLeft
    const right = left + t.offsetWidth
    if (left < c.scrollLeft) c.scrollLeft = left - 8
    else if (right > c.scrollLeft + c.clientWidth) c.scrollLeft = right - c.clientWidth + 8
  }, [index])

  // Өнгө сонгоход тэр өнгөний зураг руу шилжинэ
  const { request } = useProductImageSync()
  useEffect(() => {
    if (!request) return
    const i = images.findIndex((m) => m.id === request.id)
    if (i >= 0) go(i)
    // images-ийг зориуд хассан: зөвхөн шинэ хүсэлт ирэхэд шилжинэ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, go])

  if (count === 0) return <div className="gallery-empty img-placeholder">Зураг алга</div>

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(index + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(index - 1)
    }
  }

  return (
    <div className="pgallery">
      <div className="pgallery-stage">
        <div
          ref={track}
          className="pgallery-track"
          tabIndex={0}
          role="region"
          aria-roledescription="зургийн цомог"
          aria-label={`Барааны зураг, ${index + 1} / ${count}. Сум товчоор шилжинэ.`}
          onKeyDown={onKey}
        >
          {images.map((m, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={m.id}
              src={m.url}
              alt={m.alt}
              loading={i === 0 ? 'eager' : 'lazy'}
              draggable={false}
              aria-hidden={i !== index}
            />
          ))}
        </div>
        {count > 1 && (
          <>
            <button
              type="button"
              className="pgallery-nav prev"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Өмнөх зураг"
            >
              ‹
            </button>
            <button
              type="button"
              className="pgallery-nav next"
              onClick={() => go(index + 1)}
              disabled={index === count - 1}
              aria-label="Дараагийн зураг"
            >
              ›
            </button>
            <span className="pgallery-count" aria-hidden="true">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div ref={thumbs} className="pgallery-thumbs">
          {images.map((m, i) => (
            <button
              key={m.id}
              type="button"
              className={i === index ? 'active' : undefined}
              aria-label={`${i + 1}-р зураг`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
