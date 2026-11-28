import { redirect } from 'next/navigation'
import React from 'react'

import { getCustomer } from '@/lib/customerAuth'

import { RecentOrders } from './RecentOrders'

export const metadata = { title: 'Миний захиалгууд | Anime Shop', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function MyOrdersPage() {
  // Нэвтэрсэн бол бүх захиалга бүртгэлийн хуудсанд байна
  if (await getCustomer()) redirect('/account')
  return (
    <section>
      <h1>Миний захиалгууд</h1>
      <RecentOrders />
    </section>
  )
}
