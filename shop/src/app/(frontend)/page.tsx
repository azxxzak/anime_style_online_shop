import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { InfiniteGrid } from '@/components/InfiniteGrid'
import { ProductCard } from '@/components/ProductCard'
import { ShopToolbar } from '@/components/ShopToolbar'
import {
  catalogScope,
  listSort,
  listWhere,
  MAX_INITIAL_PAGES,
  normalizeSearch,
  PER_PAGE,
  type CatalogSearch,
} from '@/lib/catalog'
import { AUDIENCE_LABEL } from '@/lib/products'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

type Search = CatalogSearch & { page?: string }

export default async function HomePage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams
  const s = normalizeSearch(sp)
  const { franchise, audience, q, sort } = s
  const payload = await getPayload({ config: await config })

  const { roots, childrenOf, active, activeRoot, scope } = await catalogScope(payload, s.category)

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

  // Доош гүйлгэж ачаалсан хуудсууд URL-д ?page=N болж бичигддэг. Буцаж ирэхэд эхний N хуудсыг нэг дор харуулна
  const shownPages = Math.min(Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1), MAX_INITIAL_PAGES)
  const {
    docs: products,
    totalDocs,
    hasNextPage,
  } = await payload.find({
    collection: 'products',
    where: listWhere(scope, s),
    depth: 1,
    limit: PER_PAGE * shownPages,
    page: 1,
    sort: listSort(s),
    select: { source: false },
  })

  // Шүүлтүүр өөрчлөгдөхөд жагсаалт эхнээсээ эхэлнэ (page-ийг зориуд дамжуулаагүй бол)
  const href = (next: Search) => {
    const merged = { category: sp.category, franchise, audience, q, sort, ...next }
    const qs = new URLSearchParams()
    for (const [k, v] of Object.entries(merged)) if (v) qs.set(k, v)
    const str = qs.toString()
    return str ? `/?${str}` : '/'
  }
  const filtered = Boolean(sp.category || franchise || audience || q)
  // Идэвхтэй шүүлтүүрийг × товчтой chip болгож харуулна (утсан дээр шүүлтүүр нуугдсан үед ч харагдана)
  const activeFilters = [
    ...(q ? [{ key: 'q', label: `“${q}”`, clear: href({ q: undefined }) }] : []),
    ...(audience ? [{ key: 'audience', label: AUDIENCE_LABEL[audience], clear: href({ audience: undefined }) }] : []),
    ...(franchise ? [{ key: 'franchise', label: franchise, clear: href({ franchise: undefined }) }] : []),
  ]
  const listSearch: CatalogSearch = { category: s.category, franchise, audience, q, sort }

  return (
    <>
      {/* Hero зөвхөн шүүлтүүргүй нүүрэнд. Шүүлтүүр сонгосон хүнд бараа шууд харагдана */}
      {!filtered && (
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
        key={JSON.stringify(listSearch)}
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
        <InfiniteGrid
          key={JSON.stringify(listSearch)}
          search={listSearch}
          startPage={shownPages}
          hasMore={hasNextPage}
          nextHref={href({ page: String(shownPages + 1) })}
        >
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </InfiniteGrid>
      )}
    </>
  )
}
