import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { getCustomer } from '@/lib/customerAuth'
import config from '@/payload.config'

import { CheckoutForm, type CheckoutDefaults } from './CheckoutForm'

export const metadata = { title: 'Захиалах | Anime Shop' }
export const dynamic = 'force-dynamic'

export default async function CheckoutPage() {
  const payload = await getPayload({ config: await config })
  const settings = await payload.findGlobal({ slug: 'store-settings', depth: 0 })
  const zones = (settings.deliveryZones ?? []).map((z) => ({
    id: z.id!,
    name: z.name,
    description: z.description ?? null,
    feeMnt: z.feeMnt,
    area: z.area ?? null,
  }))

  // Нэвтэрсэн бол нэр, утас болон сүүлийн захиалгын хаягийг урьдчилан бөглөнө
  const customer = await getCustomer()
  let defaults: CheckoutDefaults | undefined
  if (customer) {
    const { docs } = await payload.find({
      collection: 'orders',
      where: { customer: { equals: customer.id } },
      sort: '-createdAt',
      limit: 1,
      depth: 0,
      select: { customerName: true, customerPhone: true, district: true, khoroo: true, address: true, lat: true, lng: true },
    })
    const last = docs[0]
    defaults = {
      name: last?.customerName ?? customer.name,
      phone: last?.customerPhone ?? customer.username ?? '',
      district: last?.district ?? '',
      khoroo: last?.khoroo ?? '',
      address: last?.address ?? '',
      location: last?.lat != null && last?.lng != null ? { lat: last.lat, lng: last.lng } : null,
    }
  }

  return (
    <section>
      <h1>Захиалах</h1>
      {!customer && (
        <p className="muted checkout-signin">
          <Link href="/account/login?next=/checkout">Нэвтэрвэл</Link> мэдээлэл тань бөглөгдөж,
          захиалга бүртгэлд хадгалагдана. Бүртгэлгүй ч захиалж болно.
        </p>
      )}
      {zones.length === 0 ? (
        <p className="form-error">
          Хүргэлтийн бүс тохируулаагүй байна. Admin &gt; Дэлгүүрийн тохиргоо &gt; Хүргэлт хэсэгт
          нэмнэ үү.
        </p>
      ) : (
        <CheckoutForm zones={zones} defaults={defaults} />
      )}
    </section>
  )
}
