import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { isStaffUser } from '../access'
import type { Product } from '../payload-types'
import { suggestPriceMnt, type PricingSettings } from '../lib/pricing'
import { parseImport, skuNotesFor, type ParsedImport } from '../lib/taobao'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/** Шинэчлэх үед сонгож болох хэсгүүд */
export const UPDATE_PARTS = ['sizeTable', 'detailImages', 'cost', 'images', 'price', 'options'] as const
export type UpdatePart = (typeof UPDATE_PARTS)[number]

const json = (body: unknown, status = 200) => Response.json(body, { status })

async function downloadImage(url: string): Promise<{ data: Buffer; mimetype: string; ext: string }> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15_000)
  try {
    // redirect: 'error' — alicdn-аас өөр газар руу (дотоод сүлжээ гэх мэт) шилжүүлэхийг зөвшөөрөхгүй
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'error',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; shop-importer)', referer: 'https://item.taobao.com/' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const type = (res.headers.get('content-type') ?? '').split(';')[0].trim()
    const ext = IMAGE_TYPES[type]
    if (!ext) throw new Error(`зураг биш (${type || 'төрөлгүй'})`)
    const len = Number(res.headers.get('content-length') ?? 0)
    if (len > MAX_IMAGE_BYTES) throw new Error('хэт том')
    const data = Buffer.from(await res.arrayBuffer())
    if (data.length > MAX_IMAGE_BYTES) throw new Error('хэт том')
    return { data, mimetype: type, ext }
  } finally {
    clearTimeout(timer)
  }
}

type Ctx = { payload: Payload; req: PayloadRequest; d: ParsedImport; alt: string; failed: string[] }

/** Зургуудыг 4-өөр зэрэг татаж Media-д хадгална. Холбоос → media ID. Амжилтгүйг алгасна. */
async function saveMap(ctx: Ctx, urls: string[], prefix: string, label: string): Promise<Map<string, number>> {
  const ids: (number | null)[] = new Array(urls.length).fill(null)
  // Шинэчлэх үед хуучин файлтай нэр давхцахгүйн тулд цагийн тэмдэг нэмнэ
  const stamp = Date.now().toString(36)
  let next = 0
  const worker = async () => {
    while (next < urls.length) {
      const i = next++
      try {
        const img = await downloadImage(urls[i])
        const media = await ctx.payload.create({
          collection: 'media',
          data: { alt: `${ctx.alt} ${label} ${i + 1}` },
          file: {
            data: img.data,
            mimetype: img.mimetype,
            name: `${prefix}-${stamp}-${i + 1}.${img.ext}`,
            size: img.data.length,
          },
          // req-ийг зориуд дамжуулахгүй: 4 зэрэг create нэг transaction-ыг хуваалцвал SQLite дээр
          // "filename invalid" гэх мэт санамсаргүй алдаа гардаг. Local API тул эрх шалгахгүй (admin аль хэдийн шалгагдсан).
        })
        ids[i] = media.id
      } catch (err) {
        ctx.failed.push(`${urls[i]}: ${(err as Error).message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, urls.length) }, worker))
  const out = new Map<string, number>()
  urls.forEach((u, i) => {
    if (ids[i] !== null) out.set(u, ids[i]!)
  })
  return out
}

/** Дарааллыг хадгалж media ID-уудыг буцаана */
async function saveAll(ctx: Ctx, urls: string[], prefix: string, label: string): Promise<number[]> {
  const map = await saveMap(ctx, urls, prefix, label)
  return urls.map((u) => map.get(u)).filter((x): x is number => x !== undefined)
}

const optionImageUrls = (d: ParsedImport) => [
  ...new Set(d.options.flatMap((o) => o.values.map((v) => v.image).filter((u): u is string => !!u))),
]

/** Өнгө, загварын зургийг татна. Барааны зурагтай ижил бол дахин татахгүй, тэрийг ашиглана. */
async function saveOptionImages(ctx: Ctx, reuse: Map<string, number>): Promise<Map<string, number>> {
  const todo = optionImageUrls(ctx.d).filter((u) => !reuse.has(u))
  const fresh = await saveMap(ctx, todo, `tb-${ctx.d.itemId}-sku`, 'сонголт')
  return new Map([...reuse, ...fresh])
}

/**
 * Солигдсон хуучин зургуудыг устгана. Зөвхөн энэ барааны импортоор үүссэн (tb-ITEMID-...) файлыг,
 * бараанд (зураг, дэлгэрэнгүй, сонголт аль нэгэнд) ашиглагдахаа больсон бол устгана.
 * Admin гараар нэмсэн зургийг хөндөхгүй.
 */
async function deleteReplacedMedia(ctx: Ctx, oldIds: number[], keep: number[]) {
  const candidates = [...new Set(oldIds)].filter((id) => !keep.includes(id))
  if (!candidates.length) return
  const { docs } = await ctx.payload.find({
    collection: 'media',
    where: { id: { in: candidates } },
    limit: candidates.length,
    depth: 0,
    req: ctx.req,
  })
  for (const m of docs) {
    if (m.filename?.startsWith(`tb-${ctx.d.itemId}-`)) {
      await ctx.payload.delete({ collection: 'media', id: m.id, req: ctx.req })
    }
  }
}

const guideData = (ctx: Ctx) => ({
  title: `${ctx.alt} (Taobao ${ctx.d.itemId})`.slice(0, 120),
  columns: ctx.d.sizeTable!.columns.join(', '),
  rows: ctx.d.sizeTable!.rows.map((r) => ({ cells: r.join(', ') })),
  note: 'Худалдагчийн хэмжилт. Хятад хэмжээ жижиг байдаг тул өөрийн хэмжилттэйгээ тулгаж сонгоорой.',
})

const optionsData = (
  d: ParsedImport,
  pricing: PricingSettings,
  base: number,
  cargo: number | null,
  images: Map<string, number>,
) =>
  d.options.map((o) => ({
    name: o.name,
    values: o.values.map((v) => {
      const p = v.priceCny ? suggestPriceMnt(v.priceCny, pricing, cargo) : null
      const delta = p !== null ? p - base : 0
      const image = v.image ? images.get(v.image) : undefined
      return { value: v.value, priceDeltaMnt: delta || undefined, ...(image ? { image } : {}) }
    }),
  }))

const idOf = (m: number | { id: number } | null | undefined) =>
  m == null ? null : typeof m === 'object' ? m.id : m

const mediaIdsOf = (rows: Product['images'] | Product['detailImages']) =>
  (rows ?? []).map((r) => idOf(r.image)).filter((x): x is number => x !== null)

/** Барааны бүх зураг: галерей, дэлгэрэнгүй, сонголтын зураг */
const allMediaOf = (p: Pick<Product, 'images' | 'detailImages' | 'options'>) => [
  ...mediaIdsOf(p.images),
  ...mediaIdsOf(p.detailImages),
  ...(p.options ?? []).flatMap((o) =>
    (o.values ?? []).map((v) => idOf(v.image)).filter((x): x is number => x !== null),
  ),
]

/** 409 үед admin-д харуулах одоогийн байдал */
const summary = (p: Product) => ({
  id: p.id,
  title: p.title,
  status: p.status,
  priceMnt: p.priceMnt,
  costCny: p.source?.costCny ?? null,
  images: p.images?.length ?? 0,
  detailImages: p.detailImages?.length ?? 0,
  options: p.options?.length ?? 0,
  hasSizeGuide: p.sizeGuide != null,
})

/**
 * POST /api/products/import — зөвхөн нэвтэрсэн admin.
 * mode = "create" (анхдагч): ноорог бараа үүсгэнэ. Өмнө нь импортолсон бол 409 + одоогийн байдал.
 * mode = "update": өмнө импортолсон барааны сонгосон хэсгүүдийг (update: {...}) л шинэчилнэ.
 */
export const taobaoImportEndpoint: Endpoint = {
  path: '/import',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    if (!isStaffUser(req.user)) return json({ error: 'Нэвтэрнэ үү' }, 401)

    let body: unknown
    try {
      body = await req.json?.()
    } catch {
      return json({ error: 'JSON буруу байна' }, 400)
    }
    const parsed = parseImport(body)
    if (!parsed.ok) return json({ error: parsed.error }, 400)
    const d = parsed.data
    const { payload } = req
    const raw = (body ?? {}) as { mode?: unknown; update?: Record<string, unknown> }
    const mode = raw.mode === 'update' ? 'update' : 'create'

    const existing = (
      await payload.find({
        collection: 'products',
        where: { 'source.itemId': { equals: d.itemId } },
        limit: 1,
        depth: 0,
        req,
      })
    ).docs[0]

    const settings = await payload.findGlobal({ slug: 'store-settings', depth: 0, req })
    const pricing = settings.pricing ?? {}
    const ctx: Ctx = { payload, req, d, alt: d.titleMn || d.title, failed: [] }

    // ───────── Шинэчлэх ─────────
    if (mode === 'update') {
      if (!existing) return json({ error: 'Шинэчлэх бараа олдсонгүй. Шинээр импортолно уу.' }, 404)
      const want = new Set(UPDATE_PARTS.filter((k) => raw.update?.[k] === true))
      if (want.size === 0) return json({ error: 'Шинэчлэх хэсгээ сонгоно уу' }, 400)

      ctx.alt = existing.title
      const cargo = d.cargoMnt ?? existing.source?.cargoMnt ?? pricing.cargoPerItemMnt ?? null
      const base = suggestPriceMnt(d.priceCny, pricing, cargo)
      if ((want.has('price') || want.has('options')) && base === null) {
        return json({ error: 'Дэлгүүрийн тохиргоо > Үнэ тооцоо хэсэгт юанийн ханшаа оруулна уу' }, 400)
      }

      const data: Partial<Product> = {}
      const updated: string[] = []
      const skipped: string[] = []
      const oldMedia = allMediaOf(existing)
      let galleryMap = new Map<string, number>()

      if (want.has('images')) {
        galleryMap = await saveMap(ctx, d.images, `tb-${d.itemId}`, 'зураг')
        const ids = d.images.map((u) => galleryMap.get(u)).filter((x): x is number => x !== undefined)
        if (ids.length) {
          data.images = ids.map((image) => ({ image }))
          updated.push(`барааны зураг (${ids.length})`)
        } else skipped.push('барааны зураг: татаж чадсангүй')
      }
      if (want.has('detailImages')) {
        if (d.detailImages.length === 0) skipped.push('дэлгэрэнгүй зураг: хуулсан өгөгдөлд алга')
        else {
          const ids = await saveAll(ctx, d.detailImages, `tb-${d.itemId}-detail`, 'дэлгэрэнгүй')
          if (ids.length) {
            data.detailImages = ids.map((image) => ({ image }))
            updated.push(`дэлгэрэнгүй зураг (${ids.length})`)
          } else skipped.push('дэлгэрэнгүй зураг: татаж чадсангүй')
        }
      }
      if (want.has('sizeTable')) {
        if (!d.sizeTable) skipped.push('хэмжээний хүснэгт: хуулсан өгөгдөлд алга')
        else {
          const linkedId = typeof existing.sizeGuide === 'object' ? existing.sizeGuide?.id : existing.sizeGuide
          const linked = linkedId
            ? await payload.findByID({ collection: 'size-guides', id: linkedId, depth: 0, req }).catch(() => null)
            : null
          // Энэ барааных бол засна. Олон бараанд хуваалцсан хүснэгтийг өөрчлөхгүй, шинээр үүсгэнэ.
          if (linked?.title.includes(`(Taobao ${d.itemId})`)) {
            await payload.update({ collection: 'size-guides', id: linked.id, data: guideData(ctx), req })
          } else {
            const g = await payload.create({ collection: 'size-guides', data: guideData(ctx), req })
            data.sizeGuide = g.id
          }
          updated.push(`хэмжээний хүснэгт (${d.sizeTable.rows.length} мөр)`)
        }
      }
      if (want.has('options')) {
        const optImages = await saveOptionImages(ctx, galleryMap)
        data.options = optionsData(d, pricing, base!, cargo, optImages)
        const withImage = data.options.flatMap((o) => o.values).filter((v) => v.image).length
        updated.push(`сонголтууд (${d.options.length}${withImage ? `, ${withImage} зурагтай` : ''})`)
      }
      const notes = want.has('options') ? skuNotesFor(d.options) : ''
      if (want.has('price')) {
        data.priceMnt = base!
        updated.push(`зарах үнэ (${base}₮)`)
      }
      if (want.has('cost') || want.has('price')) {
        data.source = { ...existing.source, costCny: d.priceCny, cargoMnt: cargo ?? undefined }
        if (want.has('cost')) updated.push(`өртөг (¥${d.priceCny})`)
      }
      data.source = {
        ...(data.source ?? existing.source),
        // Сонголт солигдсон бол SKU тэмдэглэлийг шинэ харгалзаагаар солино
        ...(notes ? { skuNotes: notes } : {}),
        importedAt: new Date().toISOString(),
      }

      if (updated.length === 0) {
        return json({ error: 'Шинэчлэх өгөгдөл алга', skipped, failed: ctx.failed }, 400)
      }
      await payload.update({ collection: 'products', id: existing.id, data, req })

      // Шинэ зургууд хадгалагдсаны дараа л хуучныг устгана. Аль нэг хэсэгт ашиглагдаж байгааг үлдээнэ.
      const keep = allMediaOf({
        images: data.images ?? existing.images,
        detailImages: data.detailImages ?? existing.detailImages,
        options: data.options ?? existing.options,
      })
      await deleteReplacedMedia(ctx, oldMedia, keep)
      // Энэ удаад татсан ч ашиглагдаагүй зураг (жишээ: сонголт бүтэлгүйтсэн) үлдэхгүй
      await deleteReplacedMedia(ctx, [...galleryMap.values()], keep)

      return json({ id: existing.id, mode: 'update', updated, skipped, failed: ctx.failed }, 200)
    }

    // ───────── Шинээр үүсгэх ─────────
    if (existing) {
      return json(
        { error: 'Энэ барааг өмнө нь импортолсон байна', existingId: existing.id, existing: summary(existing) },
        409,
      )
    }

    const base = suggestPriceMnt(d.priceCny, pricing, d.cargoMnt)
    if (base === null) {
      return json({ error: 'Дэлгүүрийн тохиргоо > Үнэ тооцоо хэсэгт юанийн ханшаа оруулна уу' }, 400)
    }

    // Барааны зураг нэг ч татагдахгүй бол бараа үүсгэхгүй. Дэлгэрэнгүй зураг дутуу байж болно.
    const galleryMap = await saveMap(ctx, d.images, `tb-${d.itemId}`, 'зураг')
    const mediaIds = d.images.map((u) => galleryMap.get(u)).filter((x): x is number => x !== undefined)
    if (mediaIds.length === 0) {
      return json({ error: 'Зургийг татаж чадсангүй', failed: ctx.failed }, 502)
    }
    const detailIds = await saveAll(ctx, d.detailImages, `tb-${d.itemId}-detail`, 'дэлгэрэнгүй')
    const optImages = await saveOptionImages(ctx, galleryMap)

    const sizeGuideId = d.sizeTable
      ? (await payload.create({ collection: 'size-guides', data: guideData(ctx), req })).id
      : undefined

    // SQLite/Postgres-д ID нь тоо. Байхгүй ангилал бол ангилалгүй үүсгэнэ.
    let categoryId: number | undefined
    const catNum = Number(d.categoryId)
    if (d.categoryId != null && Number.isInteger(catNum)) {
      const cat = await payload.count({ collection: 'categories', where: { id: { equals: catNum } }, req })
      if (cat.totalDocs > 0) categoryId = catNum
    }

    const product = await payload.create({
      collection: 'products',
      data: {
        title: ctx.alt,
        slug: `tb-${d.itemId}`,
        status: 'draft',
        priceMnt: base,
        category: categoryId,
        sizeGuide: sizeGuideId,
        images: mediaIds.map((id) => ({ image: id })),
        detailImages: detailIds.map((id) => ({ image: id })),
        options: optionsData(d, pricing, base, d.cargoMnt, optImages),
        source: {
          taobaoUrl: d.canonicalUrl,
          itemId: d.itemId,
          costCny: d.priceCny,
          cargoMnt: d.cargoMnt ?? pricing.cargoPerItemMnt ?? 0,
          sellerName: d.seller || undefined,
          originalTitle: d.title,
          skuNotes: skuNotesFor(d.options) || undefined,
          importedAt: new Date().toISOString(),
        },
      },
      req,
    })

    return json(
      {
        id: product.id,
        priceMnt: base,
        images: mediaIds.length,
        detailImages: detailIds.length,
        optionImages: optionImageUrls(d).filter((u) => optImages.has(u)).length,
        sizeGuide: Boolean(sizeGuideId),
        failed: ctx.failed,
      },
      201,
    )
  },
}
