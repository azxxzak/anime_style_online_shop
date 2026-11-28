import Link from 'next/link'
import React from 'react'

import { formatMnt } from '@/lib/format'
import { needsChoice } from '@/lib/options'
import { firstImage } from '@/lib/products'
import type { Product } from '@/payload-types'

import { AddToCartButton } from './AddToCartButton'

/** "5 өнгө · 10 хэмжээ" гэх мэт. Ганц утгатай сонголтыг тоолохгүй */
const optionSummary = (p: Pick<Product, 'options'>) =>
  (p.options ?? [])
    .filter((o) => (o.values?.length ?? 0) > 1)
    .map((o) => `${o.values!.length} ${o.name.toLowerCase()}`)
    .join(' · ')

/** Нүүр хуудас болон "Ижил төстэй бараа"-нд ашиглах барааны карт. Зураг depth ≥ 1-ээр populate хийгдсэн байх ёстой. */
export function ProductCard({ product: p }: { product: Product }) {
  const img = firstImage(p)
  const summary = optionSummary(p)
  return (
    <li className="card">
      <Link href={`/products/${p.slug}`} className="card-link">
        {img?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img.url} alt={img.alt} loading="lazy" />
        ) : (
          <div className="img-placeholder">Зураг алга</div>
        )}
        <span className="tag">{p.franchise}</span>
        <h3>{p.title}</h3>
        {summary && <span className="card-opts">{summary}</span>}
      </Link>
      <div className="card-foot">
        <span className="price">{formatMnt(p.priceMnt)}</span>
        {needsChoice(p) ? (
          <Link
            href={`/products/${p.slug}`}
            className="card-add"
            aria-label={`${p.title}: өнгө, хэмжээ сонгох`}
            tabIndex={-1}
          >
            +
          </Link>
        ) : (
          <AddToCartButton compact product={{ id: p.id, title: p.title, priceMnt: p.priceMnt, options: p.options }} />
        )}
      </div>
    </li>
  )
}
