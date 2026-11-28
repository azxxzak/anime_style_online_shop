'use client'

import { useEffect, useMemo, useState } from 'react'

import type { Product } from '@/payload-types'

import { type CartItem, useCart } from './cart'
import { resolveUnitPrice, selectionLabel } from './options'

export type CartLine = {
  item: CartItem
  product: Product | null
  /** null бол бараа эсвэл сонголт нь одоо худалдаанд алга */
  unit: number | null
  label: string
}

type LoadState = 'idle' | 'loading' | 'done' | 'error'

/** Сагсны бараануудыг серверээс шинээр татаж, үнийг дахин тооцно */
export function useCartLines() {
  const { items, ready } = useCart()
  const [products, setProducts] = useState<Map<string, Product>>(new Map())
  const [state, setState] = useState<LoadState>('idle')

  // Сагсанд байгаа барааны ID-ууд өөрчлөгдөх үед л шинээр татна
  const idsKey = useMemo(
    () => [...new Set(items.map((i) => String(i.productId)))].sort().join(','),
    [items],
  )

  useEffect(() => {
    if (!ready) return
    if (!idsKey) {
      setProducts(new Map())
      setState('done')
      return
    }
    const ctrl = new AbortController()
    const params = new URLSearchParams({ depth: '1', limit: '100' })
    idsKey.split(',').forEach((id, n) => params.append(`where[id][in][${n}]`, id))
    setState('loading')
    fetch(`/api/products?${params}`, { signal: ctrl.signal, credentials: 'omit' })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json() as Promise<{ docs: Product[] }>
      })
      .then(({ docs }) => {
        setProducts(new Map(docs.map((p) => [String(p.id), p])))
        setState('done')
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setState('error')
      })
    return () => ctrl.abort()
  }, [idsKey, ready])

  const lines: CartLine[] = items.map((item) => {
    const product = products.get(String(item.productId)) ?? null
    // Сонголт нь admin-аас хасагдсан бол (жишээ: XL-ийг устгасан) мөрийг хүчингүйд тооцно
    const unit = product ? resolveUnitPrice(product, item.options) : null
    const label = product
      ? selectionLabel(product, item.options)
      : Object.values(item.options).join(' / ')
    return { item, product, unit, label }
  })

  const valid = lines.filter((l) => l.product && l.unit !== null)
  const subtotal = valid.reduce((sum, l) => sum + l.unit! * l.item.qty, 0)
  const maxLead = Math.max(21, ...valid.map((l) => l.product!.leadTimeDays ?? 21))
  const loading = !ready || state === 'idle' || (state === 'loading' && products.size === 0)

  return {
    lines,
    subtotal,
    maxLead,
    loading,
    error: state === 'error',
    hasInvalid: valid.length !== lines.length,
  }
}
