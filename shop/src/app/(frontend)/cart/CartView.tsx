'use client'

import Link from 'next/link'
import React from 'react'

import { itemKey, useCart } from '@/lib/cart'
import { formatMnt } from '@/lib/format'
import { firstImage } from '@/lib/products'
import { useCartLines } from '@/lib/useCartLines'

export function CartView() {
  const { items, setQty, remove } = useCart()
  const { lines, subtotal, maxLead, loading, error, hasInvalid } = useCartLines()

  if (loading) return <p>Ачаалж байна…</p>
  if (error) return <p>Сагсыг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.</p>
  if (items.length === 0) {
    return (
      <div className="empty">
        <p>Сагс хоосон байна.</p>
        <Link href="/">Бараа үзэх</Link>
      </div>
    )
  }

  return (
    <div className="cart">
      <ul className="cart-lines">
        {lines.map(({ item, product, unit, label }) => {
          const key = itemKey(item)
          if (!product || unit === null) {
            return (
              <li key={key} className="cart-line unavailable">
                <div>
                  <strong>
                    {product ? `${product.title}: энэ сонголт одоо алга` : 'Энэ бараа одоо худалдаанд алга'}
                  </strong>
                  {label && <span className="muted"> ({label})</span>}
                </div>
                <button type="button" onClick={() => remove(item.productId, item.options)}>
                  Хасах
                </button>
              </li>
            )
          }
          const img = firstImage(product)
          return (
            <li key={key} className="cart-line">
              {img?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img.url} alt={img.alt} className="cart-thumb" />
              ) : (
                <div className="cart-thumb img-placeholder" />
              )}
              <div className="cart-line-info">
                <Link href={`/products/${product.slug}`}>{product.title}</Link>
                {label && <span className="muted">{label}</span>}
                <span className="muted">{formatMnt(unit)} / ш</span>
              </div>
              <div className="qty">
                <button
                  type="button"
                  aria-label="Хасах"
                  onClick={() => setQty(item.productId, item.options, item.qty - 1)}
                >
                  −
                </button>
                <output>{item.qty}</output>
                <button
                  type="button"
                  aria-label="Нэмэх"
                  onClick={() => setQty(item.productId, item.options, item.qty + 1)}
                >
                  +
                </button>
              </div>
              <strong className="cart-line-total">{formatMnt(unit * item.qty)}</strong>
              <button
                type="button"
                className="link-button"
                onClick={() => remove(item.productId, item.options)}
              >
                Устгах
              </button>
            </li>
          )
        })}
      </ul>

      <aside className="cart-summary">
        <div className="row">
          <span>Барааны дүн</span>
          <strong>{formatMnt(subtotal)}</strong>
        </div>
        <div className="row muted">
          <span>Хүргэлт</span>
          <span>Дараагийн алхамд</span>
        </div>
        <p className="muted">Урьдчилсан захиалга. Ойролцоогоор {maxLead} хоногт ирнэ.</p>
        {hasInvalid ? (
          <p className="form-error">Худалдаанд байхгүй барааг хасаад үргэлжлүүлнэ үү.</p>
        ) : (
          <Link href="/checkout" className="cta-link">
            Захиалах
          </Link>
        )}
      </aside>
    </div>
  )
}
