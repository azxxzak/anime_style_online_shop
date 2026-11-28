import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ORDER_STATUSES, type OrderStatus } from '@/collections/Orders'
import { getCustomer } from '@/lib/customerAuth'
import { formatMnt } from '@/lib/format'
import { isExpired } from '@/lib/orders'
import config from '@/payload.config'

import { logout } from './actions'
import { PasswordForm } from './PasswordForm'

export const metadata = { title: 'Миний бүртгэл | Anime Shop', robots: { index: false } }
export const dynamic = 'force-dynamic'

const label = (s: OrderStatus) => ORDER_STATUSES.find((x) => x.value === s)?.label ?? s
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })

export default async function AccountPage() {
  const customer = await getCustomer()
  if (!customer) redirect('/account/login')

  const payload = await getPayload({ config: await config })
  const { docs: orders } = await payload.find({
    collection: 'orders',
    where: { customer: { equals: customer.id } },
    sort: '-createdAt',
    limit: 50,
    depth: 0,
    select: { code: true, status: true, expiresAt: true, totalMnt: true, createdAt: true, items: true },
  })

  return (
    <section className="account">
      <div className="account-head">
        <div>
          <h1>{customer.name}</h1>
          <p className="muted">{customer.username}</p>
        </div>
        <form action={logout}>
          <button type="submit" className="ghost-btn">
            Гарах
          </button>
        </form>
      </div>

      <h2>Миний захиалгууд</h2>
      {orders.length === 0 ? (
        <div className="empty">
          <p>Одоогоор захиалга алга.</p>
          <Link href="/">Бараа үзэх</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => {
            const status: OrderStatus = isExpired(o) ? 'cancelled' : (o.status as OrderStatus)
            const n = (o.items ?? []).reduce((s, i) => s + (i.qty ?? 0), 0)
            return (
              <li key={o.id}>
                <Link href={`/orders/${o.code}`} className="order-row">
                  <span className="order-code">{o.code}</span>
                  <span className={`order-status s-${status}`}>{label(status)}</span>
                  <span className="muted order-meta">
                    {fmtDate(o.createdAt)}, {n} бараа, {formatMnt(o.totalMnt)}
                  </span>
                  <span className="order-go" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <PasswordForm username={customer.username} />
    </section>
  )
}
