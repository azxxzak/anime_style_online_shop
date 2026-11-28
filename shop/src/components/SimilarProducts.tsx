import { getPayload, type Where } from 'payload'
import React from 'react'

import config from '@/payload.config'
import type { Product } from '@/payload-types'

import { ProductCard } from './ProductCard'

const LIMIT = 4

const idOf = (v: unknown): number | null =>
  typeof v === 'number' ? v : v && typeof v === 'object' && 'id' in v ? (v as { id: number }).id : null

/**
 * Ижил анимэ, ижил ангиллын барааг эхэнд нь гаргана (хоёулаа таарвал хамгийн эхэнд).
 * Хүрэлцэхгүй бол ижил үндсэн ангиллын (жишээ: Хувцас) бусад бараагаар, тэгээд шинэ бараагаар нөхнө.
 */
export async function SimilarProducts({ product }: { product: Product }) {
  const payload = await getPayload({ config: await config })
  const category = product.category && typeof product.category === 'object' ? product.category : null
  const categoryId = idOf(product.category)
  const rootId = category ? (idOf(category.parent) ?? category.id) : null

  const base: Where[] = [{ status: { equals: 'published' } }, { id: { not_equals: product.id } }]
  const related: Where[] = [
    ...(product.franchise ? [{ franchise: { equals: product.franchise } }] : []),
    ...(categoryId ? [{ category: { equals: categoryId } }] : []),
  ]

  const find = (where: Where[], limit: number) =>
    payload.find({
      collection: 'products',
      where: { and: where },
      depth: 1,
      limit,
      sort: '-createdAt',
      select: { source: false },
    })

  const score = (p: Product) =>
    (product.franchise && p.franchise === product.franchise ? 2 : 0) + (idOf(p.category) === categoryId ? 1 : 0)

  let items: Product[] = []
  if (related.length) {
    const { docs } = await find([...base, { or: related }], 24)
    items = docs.sort((a, b) => score(b) - score(a)).slice(0, LIMIT)
  }

  if (items.length < LIMIT && rootId) {
    // Үндсэн ангилал болон түүний дэд ангиллууд
    const { docs: cats } = await payload.find({
      collection: 'categories',
      where: { or: [{ id: { equals: rootId } }, { parent: { equals: rootId } }] },
      depth: 0,
      limit: 100,
      select: {},
    })
    const shown = [product.id, ...items.map((p) => p.id)]
    const { docs } = await find(
      [
        { status: { equals: 'published' } },
        { id: { not_in: shown } },
        { category: { in: cats.map((c) => c.id) } },
      ],
      LIMIT - items.length,
    )
    items = [...items, ...docs]
  }

  if (items.length < LIMIT) {
    // Ангилалд бараа цөөн бол шинэ бараагаар нөхнө
    const shown = [product.id, ...items.map((p) => p.id)]
    const { docs } = await find(
      [{ status: { equals: 'published' } }, { id: { not_in: shown } }],
      LIMIT - items.length,
    )
    items = [...items, ...docs]
  }

  if (items.length === 0) return null

  return (
    <section className="similar" aria-labelledby="similar-title">
      <h2 id="similar-title">Ижил төстэй бараа</h2>
      <ul className="grid">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </ul>
    </section>
  )
}
