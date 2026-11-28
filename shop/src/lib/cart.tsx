'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { selectionKey, type Selection } from './options'

// Сагсанд зөвхөн бараа, сонголт, тоог хадгална. Үнийг сагсны хуудас серверээс шинээр авна,
// тиймээс localStorage дээрх өгөгдөлд үнэ хэзээ ч итгэхгүй.
export type CartItem = {
  productId: number | string
  options: Selection
  qty: number
}

type CartContextValue = {
  items: CartItem[]
  count: number
  ready: boolean
  add: (item: Omit<CartItem, 'qty'>, qty?: number) => void
  setQty: (productId: CartItem['productId'], options: Selection, qty: number) => void
  remove: (productId: CartItem['productId'], options: Selection) => void
  clear: () => void
  notify: (message: string) => void
}

// v2: сонголт нь нэг текст биш, олон сонголттой объект болсон
const STORAGE_KEY = 'anime-shop-cart-v2'
const MAX_QTY = 99

const CartContext = createContext<CartContextValue | null>(null)

export const itemKey = (i: Pick<CartItem, 'productId' | 'options'>) =>
  `${i.productId}::${selectionKey(i.options)}`

const isSelection = (v: unknown): v is Selection =>
  !!v &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  Object.values(v as object).every((x) => typeof x === 'string')

function load(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (i): i is CartItem =>
          i &&
          (typeof i.productId === 'number' || typeof i.productId === 'string') &&
          isSelection(i.options) &&
          Number.isInteger(i.qty) &&
          i.qty > 0,
      )
      .map((i) => ({ ...i, qty: Math.min(i.qty, MAX_QTY) }))
  } catch {
    return []
  }
}

type ToastEl = HTMLElement & { show?: (msg: string) => void }

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [ready, setReady] = useState(false)
  const toast = useRef<ToastEl>(null)

  useEffect(() => {
    setItems(load())
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Private mode гэх мэтэд хадгалж чадахгүй ч сагс санах ойд ажилласаар байна
    }
  }, [items, ready])

  const notify = useCallback((message: string) => {
    toast.current?.show?.(message)
  }, [])

  const add = useCallback<CartContextValue['add']>((item, qty = 1) => {
    const key = itemKey(item)
    setItems((prev) => {
      const existing = prev.find((i) => itemKey(i) === key)
      if (existing) {
        return prev.map((i) =>
          i === existing ? { ...i, qty: Math.min(i.qty + qty, MAX_QTY) } : i,
        )
      }
      return [...prev, { ...item, qty: Math.min(qty, MAX_QTY) }]
    })
  }, [])

  const setQty = useCallback<CartContextValue['setQty']>((productId, options, qty) => {
    const key = itemKey({ productId, options })
    setItems((prev) =>
      qty <= 0
        ? prev.filter((i) => itemKey(i) !== key)
        : prev.map((i) => (itemKey(i) === key ? { ...i, qty: Math.min(qty, MAX_QTY) } : i)),
    )
  }, [])

  const remove = useCallback<CartContextValue['remove']>((productId, options) => {
    const key = itemKey({ productId, options })
    setItems((prev) => prev.filter((i) => itemKey(i) !== key))
  }, [])

  const clear = useCallback(() => setItems([]), [])

  const value = useMemo(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      ready,
      add,
      setQty,
      remove,
      clear,
      notify,
    }),
    [items, ready, add, setQty, remove, clear, notify],
  )

  return (
    <CartContext.Provider value={value}>
      {children}
      <sakuga-toast ref={toast as React.Ref<HTMLElement>}></sakuga-toast>
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
