'use client'

import React, { Fragment, useCallback, useEffect, useRef, useState } from 'react'

import { loadMoreProducts } from '@/app/(frontend)/loadMoreProducts'
import type { CatalogSearch } from '@/lib/catalog'

type Props = {
  /** Серверээс ирсэн эхний барааны картууд */
  children: React.ReactNode
  search: CatalogSearch
  /** Одоо харагдаж байгаа сүүлийн хуудас (URL-ийн ?page) */
  startPage: number
  hasMore: boolean
  /** JavaScript-гүй үед болон хайлтын системд зориулсан дараагийн хуудасны холбоос */
  nextHref: string
}

/**
 * Барааны grid. Доод хэсэгт ойртоход дараагийн хуудсыг автоматаар ачаална.
 * Ачаалсан хуудсыг URL-д (?page=N) бичдэг тул бараа нээгээд буцахад бүгд хэвээр харагдана.
 */
export function InfiniteGrid({ children, search, startPage, hasMore: initialHasMore, nextHref }: Props) {
  const [pages, setPages] = useState<React.ReactNode[]>([])
  const [page, setPage] = useState(startPage)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const busy = useRef(false)
  const sentinel = useRef<HTMLDivElement>(null)

  const loadNext = useCallback(async () => {
    if (busy.current || !hasMore) return
    busy.current = true
    setState('loading')
    try {
      const next = page + 1
      const res = await loadMoreProducts(search, next)
      setPages((prev) => [...prev, res.items])
      setPage(next)
      setHasMore(res.hasMore)
      setState('idle')
      const url = new URL(window.location.href)
      url.searchParams.set('page', String(next))
      window.history.replaceState(window.history.state, '', url)
    } catch {
      setState('error')
    } finally {
      busy.current = false
    }
  }, [hasMore, page, search])

  // Шинэ хуудас нэмэгдсэний дараа observer дахин үүснэ: доод хэсэг харагдсаар байвал дахин ачаална
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || state !== 'idle') return
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadNext(), {
      rootMargin: '0px 0px 800px 0px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, loadNext, state])

  return (
    <>
      <ul className="grid">
        {children}
        {pages.map((items, i) => (
          <Fragment key={i}>{items}</Fragment>
        ))}
      </ul>

      {hasMore && (
        <div ref={sentinel} className="load-more" aria-live="polite">
          {state === 'error' ? (
            <>
              <p>Бараа ачаалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.</p>
              <button type="button" className="load-more-button" onClick={() => setState('idle')}>
                Дахин оролдох
              </button>
            </>
          ) : (
            <a
              className="load-more-button"
              href={nextHref}
              rel="next"
              aria-disabled={state === 'loading'}
              onClick={(e) => {
                e.preventDefault()
                loadNext()
              }}
            >
              {state === 'loading' ? 'Ачаалж байна…' : 'Цааш үзэх'}
            </a>
          )}
        </div>
      )}
    </>
  )
}
