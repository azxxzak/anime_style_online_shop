import type { Payload, Where } from 'payload'

import type { Category, Product } from '@/payload-types'

/** Нүүр хуудасны барааны жагсаалтын шүүлтүүр (URL-ийн query) */
export type CatalogSearch = {
  category?: string
  franchise?: string
  audience?: string
  q?: string
  sort?: string
}

type Audience = NonNullable<Product['audience']>

/** Нэг удаад ачаалах барааны тоо */
export const PER_PAGE = 24
/** URL-д ?page=N байвал эхний N хуудсыг нэг дор харуулна. Хэт том N-ээс сэргийлнэ */
export const MAX_INITIAL_PAGES = 10

const SORT_FIELD: Record<string, string> = {
  'price-asc': 'priceMnt',
  'price-desc': '-priceMnt',
}

const AUDIENCES: Audience[] = ['men', 'women']

/** URL-ээс ирсэн утгыг шалгаж, зөвшөөрөгдөөгүйг хаяна */
export function normalizeSearch(sp: CatalogSearch) {
  return {
    category: sp.category || undefined,
    franchise: sp.franchise || undefined,
    audience: AUDIENCES.includes(sp.audience as Audience) ? (sp.audience as Audience) : undefined,
    q: (sp.q ?? '').trim().slice(0, 60) || undefined,
    sort: sp.sort && SORT_FIELD[sp.sort] ? sp.sort : undefined,
  }
}
export type NormalizedSearch = ReturnType<typeof normalizeSearch>

/**
 * SQLite-ийн LIKE нь кирилл үсгийн том, жижгийг ялгадаг. Тиймээс бичсэнээр нь, жижгээр,
 * эхний үсгийг томоор гэсэн 3 хувилбараар хайна ("худи", "Худи", "ХУДИ" → бүгд олдоно).
 */
function searchWhere(q: string): Where {
  const lower = q.toLowerCase()
  const variants = [...new Set([q, lower, lower.charAt(0).toUpperCase() + lower.slice(1)])]
  return {
    or: variants.flatMap((v): Where[] => [{ title: { like: v } }, { franchise: { like: v } }]),
  }
}

export const parentId = (c: Category) =>
  c.parent == null ? null : typeof c.parent === 'object' ? c.parent.id : c.parent

/** Ангиллууд болон сонгосон ангиллын хүрээ (нийтлэгдсэн + тухайн ангилал, дэд ангиллууд) */
export async function catalogScope(payload: Payload, categorySlug: string | undefined) {
  const { docs: categories } = await payload.find({
    collection: 'categories',
    limit: 200,
    depth: 0,
    sort: 'order',
  })
  const roots = categories.filter((c) => parentId(c) === null)
  const childrenOf = (id: Category['id']) => categories.filter((c) => parentId(c) === id)

  // Идэвхтэй ангилал нь үндсэн эсвэл дэд ангилал байж болно
  const active = categories.find((c) => c.slug === categorySlug)
  const activeRoot = active ? (roots.find((r) => r.id === (parentId(active) ?? active.id)) ?? null) : null
  const categoryIds = active
    ? parentId(active) === null
      ? [active.id, ...childrenOf(active.id).map((c) => c.id)]
      : [active.id]
    : null

  const scope: Where[] = [
    { status: { equals: 'published' } },
    ...(categoryIds ? [{ category: { in: categoryIds } }] : []),
  ]
  return { roots, childrenOf, active, activeRoot, scope }
}

/** Хүрээн дээр франчайз, хэнд зориулсан, хайлтын шүүлтүүрийг нэмнэ */
export function listWhere(scope: Where[], s: NormalizedSearch): Where {
  return {
    and: [
      ...scope,
      ...(s.franchise ? [{ franchise: { equals: s.franchise } }] : []),
      ...(s.audience ? [{ audience: { in: [s.audience, 'unisex'] } }] : []),
      ...(s.q ? [searchWhere(s.q)] : []),
    ],
  }
}

export const listSort = (s: NormalizedSearch) => (s.sort ? [SORT_FIELD[s.sort], '-createdAt'] : '-createdAt')
