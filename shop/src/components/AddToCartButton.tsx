'use client'

import React, { useEffect, useRef, useState } from 'react'

import { useCart } from '@/lib/cart'
import { formatMnt } from '@/lib/format'
import { fxAdd, fxSelect, fxTick } from '@/lib/fx'
import {
  defaultSelection,
  needsChoice,
  resolveUnitPrice,
  selectionLabel,
  type Selection,
} from '@/lib/options'
import type { Product } from '@/payload-types'

import { useProductImageSync } from './ProductImageSync'

type Props = {
  product: Pick<Product, 'id' | 'title' | 'priceMnt' | 'options'>
  /** Картан дээрх жижиг "+" товч. Сонголт шаардлагатай бараанд картнаас нэмэхгүй */
  compact?: boolean
}

type SakugaButtonEl = HTMLElement & { done?: (ms?: number) => void }
type OptionValue = NonNullable<NonNullable<Product['options']>[number]['values']>[number]

/** Сонголтын зураг (populate хийгдсэн бол) */
const thumbOf = (v: OptionValue) =>
  v.image && typeof v.image === 'object' && v.image.url
    ? { id: v.image.id, url: v.image.url }
    : null

export function AddToCartButton({ product, compact }: Props) {
  const { add, notify } = useCart()
  const { show } = useProductImageSync()
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(product))
  const [qty, setQty] = useState(1)
  const [boxVisible, setBoxVisible] = useState(true)
  const [flash, setFlash] = useState(false)
  const button = useRef<SakugaButtonEl>(null)
  const box = useRef<HTMLDivElement>(null)

  const options = (product.options ?? []).filter((o) => o.name && o.values?.length)
  const unit = resolveUnitPrice(product, selection)
  const complete = unit !== null
  const missing = options.filter((o) => !selection[o.name]).map((o) => o.name.toLowerCase())
  const missingText = missing.length
    ? `${missing.join(', ').replace(/^./, (c) => c.toUpperCase())} сонгоно уу`
    : ''

  // Сонголт дутуу үед товчийг идэвхгүй болгоно. Custom element тул атрибутыг шууд тавина.
  useEffect(() => {
    button.current?.toggleAttribute('disabled', !complete)
  }, [complete])

  // Худалдан авах хайрцаг дэлгэцээс гарвал утсан дээр доод мөрөнд товч гаргана
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setBoxVisible(e.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const onAdd = () => {
    if (!complete) return
    add({ productId: product.id, options: selection }, qty)
    button.current?.done?.()
    const label = selectionLabel(product, selection)
    notify(`${product.title}${label ? ` (${label})` : ''} сагсанд нэмэгдлээ`)
  }

  const choose = (name: string, v: OptionValue) => {
    setSelection((s) => ({ ...s, [name]: v.value }))
    const t = thumbOf(v)
    if (t) show(t.id)
  }

  // Доод мөрийн товч: сонголт дутуу бол хайрцаг руу гүйлгэж, дутууг тодруулна
  const onBarClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (complete) {
      fxAdd(e.currentTarget)
      return onAdd()
    }
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlash(true)
    window.setTimeout(() => setFlash(false), 1200)
  }

  if (compact) {
    if (needsChoice(product)) return null
    return (
      <button
        type="button"
        className="card-add"
        onClick={(e) => {
          fxAdd(e.currentTarget)
          onAdd()
        }}
        aria-label={`${product.title}: сагсанд хийх`}
      >
        +
      </button>
    )
  }

  return (
    <>
      <div className="toned" ref={box}>
        <div className={flash ? 'purchase flash' : 'purchase'}>
          {options.map((o) => (
            <fieldset key={o.id ?? o.name} className="option-group">
              <legend>
                {o.name}
                {selection[o.name] && <span className="muted">: {selection[o.name]}</span>}
              </legend>
              <div className="option-values">
                {o.values!.map((v) => {
                  const t = thumbOf(v)
                  return (
                    <label key={v.id ?? v.value} className={t ? 'option-value with-image' : 'option-value'}>
                      <input
                        type="radio"
                        name={`opt-${o.name}`}
                        value={v.value}
                        checked={selection[o.name] === v.value}
                        onChange={(e) => {
                          choose(o.name, v)
                          fxSelect(e.currentTarget.nextElementSibling)
                        }}
                      />
                      <span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {t && <img src={t.url} alt="" loading="lazy" />}
                        {v.value}
                        {v.priceDeltaMnt ? <small> +{formatMnt(v.priceDeltaMnt)}</small> : null}
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ))}

          <div className="field">
            <span>Тоо</span>
            <div className="qty">
              <button
                type="button"
                onClick={(e) => {
                  if (qty > 1) fxTick(e.currentTarget, false)
                  setQty((q) => Math.max(1, q - 1))
                }}
                aria-label="Хасах"
              >
                −
              </button>
              <output aria-live="polite">{qty}</output>
              <button
                type="button"
                onClick={(e) => {
                  if (qty < 99) fxTick(e.currentTarget, true)
                  setQty((q) => Math.min(99, q + 1))
                }}
                aria-label="Нэмэх"
              >
                +
              </button>
            </div>
          </div>

          <p className="purchase-total">{formatMnt((unit ?? product.priceMnt) * qty)}</p>
          <sakuga-button ref={button as React.Ref<HTMLElement>} onClick={onAdd}>
            Сагсанд хийх
          </sakuga-button>
          {!complete && missingText && (
            <p className="hint" role="status">
              {missingText}
            </p>
          )}
        </div>
      </div>

      {/* Утсан дээр: хайрцаг харагдахгүй үед доод мөрөнд үнэ + товч */}
      <div className={boxVisible ? 'buybar' : 'buybar show'} aria-hidden={boxVisible}>
        <div className="buybar-info">
          <strong>{formatMnt((unit ?? product.priceMnt) * qty)}</strong>
          <span>{complete ? selectionLabel(product, selection) || `${qty} ширхэг` : missingText}</span>
        </div>
        <button type="button" className="buybar-cta" onClick={onBarClick} tabIndex={boxVisible ? -1 : 0}>
          {complete ? 'Сагсанд хийх' : 'Сонгох'}
        </button>
      </div>
    </>
  )
}
