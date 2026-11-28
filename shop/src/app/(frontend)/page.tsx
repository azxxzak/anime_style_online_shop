import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React from 'react'

import { ProductCard } from '@/components/ProductCard'
import { ShopToolbar } from '@/components/ShopToolbar'
import { AUDIENCE_LABEL } from '@/lib/products'
import config from '@/payload.config'
import type { Category, Product } from '@/payload-types'

export const dynamic = 'force-dynamic'

type Audience = NonNullable<Product['audience']>
type Search = {
  category?: string
  franchise?: string
  audience?: string
  page?: string
  q?: string
  sort?: string
}

const SORT_FIELD: Record<string, string> = {
  'price-asc': 'priceMnt',
  'price-desc': '-priceMnt',
}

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

const PER_PAGE = 24

/** 1 … 4 5 6 … 12 маягийн хуудасны дугаарууд */
function pageWindow(current: number, total: number): (number | '…')[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total))
  const sorted = [...pages].sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

const AUDIENCES: Audience[] = ['men', 'women']

const parentId = (c: Category) =>
  c.parent == null ? null : typeof c.parent === 'object' ? c.parent.id : c.parent

export default async function HomePage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams
  const audience = AUDIENCES.includes(sp.audience as Audience) ? (sp.audience as Audience) : undefined
  const franchise = sp.franchise || undefined
  const q = (sp.q ?? '').trim().slice(0, 60) || undefined
  const sort = sp.sort && SORT_FIELD[sp.sort] ? sp.sort : undefined
  const payload = await getPayload({ config: await config })

  const { docs: categories } = await payload.find({
    collection: 'categories',
    limit: 200,
    depth: 0,
    sort: 'order',
  })
  const roots = categories.filter((c) => parentId(c) === null)
  const childrenOf = (id: Category['id']) => categories.filter((c) => parentId(c) === id)

  // Идэвхтэй ангилал нь үндсэн эсвэл дэд ангилал байж болно
  const active = categories.find((c) => c.slug === sp.category)
  const activeRoot = active
    ? (roots.find((r) => r.id === (parentId(active) ?? active.id)) ?? null)
    : null
  const categoryIds = active
    ? parentId(active) === null
      ? [active.id, ...childrenOf(active.id).map((c) => c.id)]
      : [active.id]
    : null

  const scope: Where[] = [
    { status: { equals: 'published' } },
    ...(categoryIds ? [{ category: { in: categoryIds } }] : []),
  ]

  // Шүүлтүүрийн chip-үүдийг одоогийн ангилал доторх бараанаас гаргана
  const { docs: scoped } = await payload.find({
    collection: 'products',
    where: { and: scope },
    limit: 1000,
    depth: 0,
    select: { franchise: true, audience: true },
  })
  const franchises = [...new Set(scoped.map((p) => p.franchise).filter(Boolean))].sort() as string[]
  const showAudience = scoped.some((p) => p.audience === 'men' || p.audience === 'women')

  const requestedPage = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1)
  const {
    docs: products,
    totalDocs,
    totalPages,
    page: currentPage = 1,
  } = await payload.find({
    collection: 'products',
    where: {
      and: [
        ...scope,
        ...(franchise ? [{ franchise: { equals: franchise } }] : []),
        ...(audience ? [{ audience: { in: [audience, 'unisex'] } }] : []),
        ...(q ? [searchWhere(q)] : []),
      ],
    },
    depth: 1,
    limit: PER_PAGE,
    page: requestedPage,
    sort: sort ? [SORT_FIELD[sort], '-createdAt'] : '-createdAt',
    select: { source: false },
  })

  // Шүүлтүүр өөрчлөгдөхөд хуудас 1 рүү буцна (page-ийг зориуд дамжуулаагүй бол)
  const href = (next: Search) => {
    const merged = { category: sp.category, franchise, audience, q, sort, ...next }
    const qs = new URLSearchParams()
    for (const [k, v] of Object.entries(merged)) if (v) qs.set(k, v)
    const s = qs.toString()
    return s ? `/?${s}` : '/'
  }
  const filtered = Boolean(sp.category || franchise || audience || q)
  // Идэвхтэй шүүлтүүрийг × товчтой chip болгож харуулна (утсан дээр шүүлтүүр нуугдсан үед ч харагдана)
  const activeFilters = [
    ...(q ? [{ key: 'q', label: `“${q}”`, clear: href({ q: undefined }) }] : []),
    ...(audience ? [{ key: 'audience', label: AUDIENCE_LABEL[audience], clear: href({ audience: undefined }) }] : []),
    ...(franchise ? [{ key: 'franchise', label: franchise, clear: href({ franchise: undefined }) }] : []),
  ]

  return (
    <>
      {/* Hero зөвхөн нүүрний эхний хуудсанд. Шүүлтүүр сонгосон хүнд бараа шууд харагдана */}
      {!filtered && currentPage === 1 && (
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-panel">
          <h1 id="hero-title">Дуртай баатраа гэртээ авчир</h1>
          <p className="narration">
            Захиалснаас хойш 2–4 долоо хоногт Улаанбаатарт хүргэнэ.{' '}
            <Link href="/how-to-order">Хэрхэн захиалах вэ?</Link>
          </p>
        </div>
        <p className="hero-spine" aria-hidden="true">
          アニメグッズ
        </p>
      </section>
      )}

      <nav className="filters" aria-label="Ангилал">
        <div className="chips">
          <Link className={!activeRoot ? 'chip active' : 'chip'} href="/">
            Бүгд
          </Link>
          {roots.map((c) => (
            <Link
              key={c.id}
              className={activeRoot?.id === c.id ? 'chip active' : 'chip'}
              href={href({ category: c.slug, franchise: undefined, audience: undefined })}
            >
              {c.title}
            </Link>
          ))}
        </div>

        {activeRoot && childrenOf(activeRoot.id).length > 0 && (
          <div className="chips">
            <Link
              className={active?.id === activeRoot.id ? 'chip sub active' : 'chip sub'}
              href={href({ category: activeRoot.slug })}
            >
              Бүх {activeRoot.title.toLowerCase()}
            </Link>
            {childrenOf(activeRoot.id).map((c) => (
              <Link
                key={c.id}
                className={active?.id === c.id ? 'chip sub active' : 'chip sub'}
                href={href({ category: c.slug })}
              >
                {c.title}
              </Link>
            ))}
          </div>
        )}

      </nav>

      <ShopToolbar
        key={JSON.stringify(sp)}
        category={sp.category}
        q={q}
        sort={sort}
        audience={audience}
        franchise={franchise}
        franchises={franchises}
        showAudience={showAudience}
      />

      <div className="results-bar">
        <p className="results-count" aria-live="polite">
          {totalDocs} бараа
        </p>
        {activeFilters.map((f) => (
          <Link key={f.key} href={f.clear} className="active-filter" aria-label={`${f.label} шүүлтүүрийг арилгах`}>
            {f.label}
            {/* × тэмдгийг фонтоос биш SVG-ээр: фонт бүрт байрлал нь өөр болж голдоо байхгүй байсан */}
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="10" fill="#1d1a4a" />
              <path d="M6.6 6.6l6.8 6.8M13.4 6.6l-6.8 6.8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </Link>
        ))}
        {activeFilters.length > 1 && (
          <Link href={href({ q: undefined, audience: undefined, franchise: undefined })} className="clear-filters">
            Бүгдийг арилгах
          </Link>
        )}
      </div>


      {products.length === 0 ? (
        <p className="empty">
          {q ? (
            <>
              “{q}” гэсэн бараа олдсонгүй. Өөр үгээр, эсвэл анимэ, баатрын нэрээр (латинаар) хайгаад үзээрэй.{' '}
              <Link href={href({ q: undefined })}>Хайлтыг арилгах</Link>
            </>
          ) : filtered ? (
            <>
              Энэ шүүлтүүрт бараа алга. <Link href="/">Бүгдийг харах</Link>
            </>
          ) : (
            <>
              Одоогоор бараа алга. <a href="/admin">Админ</a> руу орж бараа нэмээд, төлвийг
              &quot;Нийтлэгдсэн&quot; болгоно уу.
            </>
          )}
        </p>
      ) : (
        <ul className="grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Хуудас">
          {currentPage > 1 ? (
            <Link
              className="page-link"
              href={href({ page: currentPage - 1 === 1 ? undefined : String(currentPage - 1) })}
              rel="prev"
            >
              ‹ Өмнөх
            </Link>
          ) : (
            <span className="page-link disabled">‹ Өмнөх</span>
          )}
          {pageWindow(currentPage, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="page-gap">
                …
              </span>
            ) : (
              <Link
                key={p}
                className={p === currentPage ? 'page-link current' : 'page-link'}
                href={href({ page: p === 1 ? undefined : String(p) })}
                aria-current={p === currentPage ? 'page' : undefined}
              >
                {p}
              </Link>
            ),
          )}
          {currentPage < totalPages ? (
            <Link className="page-link" href={href({ page: String(currentPage + 1) })} rel="next">
              Дараах ›
            </Link>
          ) : (
            <span className="page-link disabled">Дараах ›</span>
          )}
        </nav>
      )}
    </>
  )
}
