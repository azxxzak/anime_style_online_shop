import type { Category, Media, Product } from '@/payload-types'

export const AUDIENCE_LABEL: Record<NonNullable<Product['audience']>, string> = {
  unisex: 'Unisex',
  men: 'Эрэгтэй',
  women: 'Эмэгтэй',
}

export function firstImage(product: Product): Media | null {
  const img = product.images?.[0]?.image
  return img && typeof img === 'object' ? img : null
}

export function categoryOf(product: Product): Category | null {
  return product.category && typeof product.category === 'object' ? product.category : null
}
