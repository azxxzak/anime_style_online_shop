'use client'

import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { useCart } from '@/lib/cart'

export function Header() {
  const { count, ready } = useCart()
  // Сагсанд бараа нэмэгдэхэд бөмбөлөг "үсэрч", дээр нь +N гарна.
  // Хуудас ачаалагдах үеийн анхны тоонд (localStorage-аас уншсан) анимэйшн хийхгүй.
  const prev = useRef<number | null>(null)
  const [pop, setPop] = useState<{ n: number; key: number } | null>(null)

  useEffect(() => {
    if (!ready) return
    if (prev.current !== null && count > prev.current) {
      const n = count - prev.current
      setPop((p) => ({ n, key: (p?.key ?? 0) + 1 }))
    }
    prev.current = count
  }, [count, ready])

  return (
    <header className="site-header">
      <Link href="/" className="brand">
        Anime Shop <span className="brand-jp" lang="ja">アニメ店</span>
      </Link>
      <nav className="header-nav">
        <Link href="/orders" className="header-link">
          Захиалга
        </Link>
        {/* Нэвтрээгүй бол /account нь нэвтрэх хуудас руу шилжүүлнэ */}
        <Link href="/account" className="icon-btn header-account" aria-label="Миний бүртгэл">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" strokeWidth="2.6" />
            <path d="M4.5 20.5c1.2-4 4-6 7.5-6s6.3 2 7.5 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </Link>
        <Link
          // key солигдоход элемент дахин үүсч, CSS анимэйшн дахин эхэлнэ
          key={pop?.key ?? 0}
          href="/cart"
          className={pop ? 'cart-link bump' : 'cart-link'}
          aria-label={`Сагс, ${count} бараа`}
        >
          Сагс
          {ready && count > 0 && <span className="cart-count">{count}</span>}
          {pop && (
            <span className="cart-pop" aria-hidden="true">
              +{pop.n}
            </span>
          )}
        </Link>
      </nav>
    </header>
  )
}
