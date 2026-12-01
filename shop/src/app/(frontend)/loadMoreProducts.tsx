'use server'

import { getPayload } from 'payload'
import React from 'react'

import { ProductCard } from '@/components/ProductCard'
import { catalogScope, listSort, listWhere, normalizeSearch, PER_PAGE, type CatalogSearch } from '@/lib/catalog'
import config from '@/payload.config'

/** Нүүр хуудсыг доош гүйлгэхэд дараагийн хуудасны барааны картуудыг буцаана */
export async function loadMoreProducts(search: CatalogSearch, page: number) {
  const s = normalizeSearch(search)
  const safePage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), 1000)
  const payload = await getPayload({ config: await config })
  const { scope } = await catalogScope(payload, s.category)
  const res = await payload.find({
    collection: 'products',
    where: listWhere(scope, s),
    depth: 1,
    limit: PER_PAGE,
    page: safePage,
    sort: listSort(s),
    select: { source: false },
  })
  return {
    items: res.docs.map((p) => <ProductCard key={p.id} product={p} />),
    hasMore: res.hasNextPage,
  }
}
