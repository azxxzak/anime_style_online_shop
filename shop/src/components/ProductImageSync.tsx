'use client'

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'

/** Өнгө сонгоход галерейг тэр өнгөний зураг руу шилжүүлэх хүсэлт. n нь ижил зургийг дахин сонгоход ч ажиллуулна. */
type Request = { id: number | string; n: number }

const Ctx = createContext<{ request: Request | null; show: (id: number | string) => void }>({
  request: null,
  show: () => {},
})

export function ProductImageSync({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null)
  const show = useCallback((id: number | string) => setRequest((r) => ({ id, n: (r?.n ?? 0) + 1 })), [])
  const value = useMemo(() => ({ request, show }), [request, show])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useProductImageSync = () => useContext(Ctx)
