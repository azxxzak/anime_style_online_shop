import type { Product } from '@/payload-types'

/** Сонголтын нэр → сонгосон утга. Жишээ: { Хэмжээ: 'M', Өнгө: 'Хар' } */
export type Selection = Record<string, string>

type ProductOptions = Pick<Product, 'options' | 'priceMnt'>

const optionsOf = (p: ProductOptions) =>
  (p.options ?? []).filter((o) => o.name && o.values && o.values.length > 0)

/** Сагсанд ижил бараа, ижил сонголтыг нэгтгэхэд ашиглах түлхүүр */
export function selectionKey(sel: Selection): string {
  return Object.keys(sel)
    .sort()
    .map((k) => `${k}=${sel[k]}`)
    .join('|')
}

/** Хэрэглэгч ямар нэг зүйл сонгох шаардлагатай эсэх (2+ утгатай сонголт байвал) */
export function needsChoice(p: ProductOptions): boolean {
  return optionsOf(p).some((o) => o.values!.length > 1)
}

/** Ганц утгатай сонголтуудыг автоматаар бөглөнө */
export function defaultSelection(p: ProductOptions): Selection {
  const sel: Selection = {}
  for (const o of optionsOf(p)) if (o.values!.length === 1) sel[o.name] = o.values![0].value
  return sel
}

/**
 * Сонголт бүрэн, зөв бол нэгжийн үнийг буцаана. Дутуу эсвэл байхгүй утга бол null.
 * Сагсны үнийг үргэлж энэ функцээр, серверээс авсан шинэ өгөгдлөөр тооцно.
 */
export function resolveUnitPrice(p: ProductOptions, sel: Selection): number | null {
  const opts = optionsOf(p)
  const known = new Set(opts.map((o) => o.name))
  // Бараанд байхгүй сонголт ирвэл (админ хассан гэх мэт) хүчингүй
  if (Object.keys(sel).some((k) => !known.has(k))) return null
  let price = p.priceMnt
  for (const o of opts) {
    const v = o.values!.find((x) => x.value === sel[o.name])
    if (!v) return null
    price += v.priceDeltaMnt ?? 0
  }
  return Math.max(0, price)
}

/** Сонголтыг барааны дарааллаар харуулах: "M / Хар" */
export function selectionLabel(p: ProductOptions, sel: Selection): string {
  return optionsOf(p)
    .map((o) => sel[o.name])
    .filter(Boolean)
    .join(' / ')
}
