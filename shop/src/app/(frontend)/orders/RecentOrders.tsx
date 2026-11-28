'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { loadRecentOrders, orderHref, type RecentOrder } from '@/lib/recentOrders'

/** Зочноор (бүртгэлгүй) хийсэн, энэ browser-т хадгалсан захиалгууд */
export function RecentOrders() {
  const [orders, setOrders] = useState<RecentOrder[] | null>(null)
  useEffect(() => setOrders(loadRecentOrders()), [])

  return (
    <>
      {orders === null ? (
        <p>Ачаалж байна…</p>
      ) : orders.length === 0 ? (
        <div className="empty">
          <p>Энэ төхөөрөмжөөс хийсэн захиалга алга.</p>
          <Link href="/">Бараа үзэх</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.code}>
              {/* Мөр бүтнээрээ холбоос: хайрцгийн аль ч хэсэгт дарахад захиалга нээгдэнэ */}
              <Link href={orderHref(o)} className="order-row">
                <span className="order-code">{o.code}</span>
                <span className="muted">
                  {new Date(o.createdAt).toLocaleDateString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })}
                </span>
                <span className="order-go" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">
        Эдгээр захиалга зөвхөн энэ browser-т хадгалагдана.{' '}
        <Link href="/account/login?next=/account">Нэвтэрвэл</Link> бүртгэлд тань нэмэгдэж, аль ч
        төхөөрөмжөөс харагдана.
      </p>
    </>
  )
}
