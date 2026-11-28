// Туршилтын (DEMO) өгөгдөл. Жинхэнэ бараа биш.
// Ажиллуулах: pnpm payload run src/seed.ts
// Дахин ажиллуулахад slug-аар шалгаж, байгааг алгасна.
import { getPayload } from 'payload'
import sharp from 'sharp'

import config from './payload.config'
import type { Product } from './payload-types'

type CatSeed = { title: string; slug: string; order: number; children: { title: string; slug: string }[] }

const categoryTree: CatSeed[] = [
  {
    title: 'Анимэ бараа',
    slug: 'anime-goods',
    order: 10,
    children: [
      { title: 'Акрил стенд', slug: 'acrylic-stands' },
      { title: 'Тэмдэг', slug: 'badges' },
      { title: 'Түлхүүрийн зүүлт', slug: 'keychains' },
      { title: 'Наалт', slug: 'stickers' },
      { title: 'Постер', slug: 'posters' },
      { title: 'Хулганы дэвсгэр', slug: 'mousepads' },
    ],
  },
  {
    title: 'Хувцас',
    slug: 'clothing',
    order: 20,
    children: [
      { title: 'Hoodie', slug: 'hoodies' },
      { title: 'Цамц', slug: 'tees' },
      { title: 'Өмд', slug: 'pants' },
    ],
  },
  {
    title: 'Гутал',
    slug: 'shoes',
    order: 30,
    children: [
      { title: 'Пүүз', slug: 'sneakers' },
      { title: 'Гэрийн шаахай', slug: 'slippers' },
    ],
  },
  {
    title: 'Аксессуар',
    slug: 'accessories',
    order: 40,
    children: [
      { title: 'Утасны гэр', slug: 'phone-cases' },
      { title: 'Цүнх', slug: 'bags' },
      { title: 'Оймс', slug: 'socks' },
    ],
  },
]

const sizeGuides = [
  {
    key: 'hoodie',
    title: 'DEMO Oversized hoodie',
    columns: 'Хэмжээ, Цээж (см), Урт (см), Мөр (см)',
    rows: ['S, 108, 68, 50', 'M, 112, 70, 52', 'L, 116, 72, 54', 'XL, 120, 74, 56', 'XXL, 124, 76, 58'],
    note: 'Oversized загвар. Биедээ таг таарсныг хүсвэл нэг размер жижиг ав.',
  },
  {
    key: 'tee',
    title: 'DEMO Эмэгтэй цамц',
    columns: 'Хэмжээ, Цээж (см), Урт (см)',
    rows: ['S, 96, 64', 'M, 100, 66', 'L, 104, 68'],
    note: 'Хятад хэмжээ жижиг байдаг тул нэг размер том авахыг зөвлөж байна.',
  },
  {
    key: 'pants',
    title: 'DEMO Эрэгтэй өмд',
    columns: 'Хэмжээ, Бүсэлхий (см), Урт (см)',
    rows: ['M, 72, 98', 'L, 76, 100', 'XL, 80, 102'],
  },
  {
    key: 'shoes',
    title: 'DEMO Пүүз',
    columns: 'EU, Хөлийн урт (см)',
    rows: ['36, 22.5', '37, 23.0', '38, 23.5', '39, 24.0', '40, 24.5', '41, 25.0', '42, 25.5', '43, 26.0', '44, 26.5'],
    note: 'Хөлөө өсгийнөөс хурууны үзүүр хүртэл хэмжээд, хүснэгтээс тохирохыг сонго.',
  },
]

type Opt = { name: string; values: (string | [string, number])[] }
type ProductSeed = {
  title: string
  slug: string
  category: string
  priceMnt: number
  color: string
  audience?: Product['audience']
  franchise?: string
  licensed?: boolean
  options?: Opt[]
  sizeGuide?: string
}

const sizes = (list: string[], extra: Record<string, number> = {}): Opt => ({
  name: 'Хэмжээ',
  values: list.map((s) => (extra[s] ? [s, extra[s]] : s)),
})

const products: ProductSeed[] = [
  // Анимэ бараа
  { title: 'DEMO Акрил стенд A', slug: 'demo-stand-a', category: 'acrylic-stands', franchise: 'Jujutsu Kaisen', priceMnt: 29000, color: '#6b4fd8', options: [{ name: 'Хэмжээ', values: ['15 см', ['20 см', 10000]] }] },
  { title: 'DEMO Акрил стенд B', slug: 'demo-stand-b', category: 'acrylic-stands', franchise: 'One Piece', priceMnt: 29000, color: '#ff4f9a', licensed: true },
  { title: 'DEMO Тэмдгийн багц (6 ш)', slug: 'demo-badges-6', category: 'badges', franchise: 'Demon Slayer', priceMnt: 35000, color: '#2bb3a3' },
  { title: 'DEMO Тэмдэг 58мм', slug: 'demo-badge-58', category: 'badges', franchise: 'Chainsaw Man', priceMnt: 8000, color: '#f2a516' },
  { title: 'DEMO Түлхүүрийн зүүлт', slug: 'demo-keychain', category: 'keychains', franchise: 'Spy x Family', priceMnt: 15000, color: '#e2556f', options: [{ name: 'Дүр', values: ['Anya', 'Loid', 'Yor'] }] },
  { title: 'DEMO Наалтын хуудас', slug: 'demo-stickers', category: 'stickers', franchise: 'Jujutsu Kaisen', priceMnt: 6000, color: '#4a7bd8' },
  { title: 'DEMO Постер A3', slug: 'demo-poster-a3', category: 'posters', franchise: 'One Piece', priceMnt: 18000, color: '#d8774a' },
  { title: 'DEMO Desk mat 80×30', slug: 'demo-deskmat', category: 'mousepads', franchise: 'Demon Slayer', priceMnt: 49000, color: '#1b1530' },

  // Хувцас
  { title: 'DEMO Oversized hoodie', slug: 'demo-hoodie', category: 'hoodies', franchise: 'Jujutsu Kaisen', audience: 'unisex', priceMnt: 89000, color: '#2d2a5a', sizeGuide: 'hoodie', options: [sizes(['S', 'M', 'L', 'XL', 'XXL'], { XXL: 5000 }), { name: 'Өнгө', values: ['Хар', 'Цагаан'] }] },
  { title: 'DEMO Harajuku цамц', slug: 'demo-harajuku-tee', category: 'tees', audience: 'women', priceMnt: 45000, color: '#f48fb1', sizeGuide: 'tee', options: [sizes(['S', 'M', 'L']), { name: 'Өнгө', values: ['Ягаан', 'Цагаан'] }] },
  { title: 'DEMO Techwear өмд', slug: 'demo-techwear-pants', category: 'pants', audience: 'men', priceMnt: 79000, color: '#3a3f47', sizeGuide: 'pants', options: [sizes(['M', 'L', 'XL'])] },

  // Гутал
  { title: 'DEMO Анимэ хээтэй пүүз', slug: 'demo-sneakers', category: 'sneakers', franchise: 'Naruto', audience: 'unisex', priceMnt: 119000, color: '#ff8a3d', sizeGuide: 'shoes', options: [sizes(['36', '37', '38', '39', '40', '41', '42', '43', '44'])] },
  { title: 'DEMO Зөөлөн гэрийн шаахай', slug: 'demo-slippers', category: 'slippers', audience: 'women', priceMnt: 29000, color: '#c9b8ff', options: [sizes(['36-38', '39-41'])] },

  // Аксессуар
  { title: 'DEMO Утасны гэр', slug: 'demo-phone-case', category: 'phone-cases', franchise: 'Chainsaw Man', priceMnt: 25000, color: '#e2453c', options: [{ name: 'Утас', values: ['iPhone 13', 'iPhone 14', 'iPhone 15', ['iPhone 16 Pro', 3000], 'Galaxy S24'] }, { name: 'Дүр', values: ['Denji', 'Power'] }] },
  { title: 'DEMO Ita цүнх', slug: 'demo-ita-bag', category: 'bags', audience: 'women', priceMnt: 65000, color: '#9d7bea' },
  { title: 'DEMO Оймс (3 хос)', slug: 'demo-socks', category: 'socks', franchise: 'Spy x Family', priceMnt: 19000, color: '#58b368' },
]

async function placeholder(text: string, color: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">
    <rect width="800" height="800" fill="${color}"/>
    <g stroke="#fff" stroke-opacity=".18" stroke-width="6">
      ${Array.from({ length: 16 }, (_, i) => `<line x1="400" y1="400" x2="${400 + 600 * Math.cos(i / 2.546)}" y2="${400 + 600 * Math.sin(i / 2.546)}"/>`).join('')}
    </g>
    <text x="400" y="420" font-family="Helvetica, Arial, sans-serif" font-size="56" font-weight="700"
      fill="#fff" text-anchor="middle">${text}</text>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

const payload = await getPayload({ config })

async function upsertBySlug<T extends 'categories'>(collection: T, slug: string, data: Record<string, unknown>) {
  const found = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1 })
  return found.docs[0] ?? (await payload.create({ collection, data: data as never }))
}

// Ангилал
const catIds = new Map<string, number | string>()
for (const root of categoryTree) {
  const r = await upsertBySlug('categories', root.slug, { title: root.title, slug: root.slug, order: root.order })
  catIds.set(root.slug, r.id)
  let i = 0
  for (const child of root.children) {
    const c = await upsertBySlug('categories', child.slug, { ...child, parent: r.id, order: ++i * 10 })
    catIds.set(child.slug, c.id)
  }
}

// Хэмжээний хүснэгт
const guideIds = new Map<string, number | string>()
for (const g of sizeGuides) {
  const found = await payload.find({ collection: 'size-guides', where: { title: { equals: g.title } }, limit: 1 })
  const doc =
    found.docs[0] ??
    (await payload.create({
      collection: 'size-guides',
      data: { title: g.title, columns: g.columns, rows: g.rows.map((cells) => ({ cells })), note: g.note },
    }))
  guideIds.set(g.key, doc.id)
}

// DEMO: Улаанбаатарын төвийг ойролцоогоор хамарсан хил. Жинхэнэ А бүсээ geojson.io дээр зурж солино.
const DEMO_A_ZONE = {
  type: 'Polygon',
  coordinates: [
    [
      [106.86, 47.895],
      [106.975, 47.895],
      [106.985, 47.93],
      [106.94, 47.945],
      [106.87, 47.935],
      [106.86, 47.895],
    ],
  ],
}

// Дэлгүүрийн тохиргоо: зөвхөн хоосон талбаруудыг бөглөнө, таны оруулсныг дарахгүй
const settings = await payload.findGlobal({ slug: 'store-settings' })
const existingZones = settings.deliveryZones ?? []
const noAreasYet = existingZones.every((z) => !z.area)
await payload.updateGlobal({
  slug: 'store-settings',
  data: {
    sizeExchangeNote:
      settings.sizeExchangeNote ||
      'DEMO: Хэмжээ солих журмаа Admin > Дэлгүүрийн тохиргоо хэсгээс бичнэ үү.',
    deliveryZones: existingZones.length
      ? // Хилгүй DEMO бүс байвал л А бүсэд DEMO хил нэмнэ
        existingZones.map((z) =>
          noAreasYet && z.name === 'Хотын төв (А бүс)' ? { ...z, area: DEMO_A_ZONE } : z,
        )
      : [
          { name: 'Хотын төв (А бүс)', description: 'DEMO хил: жинхэнэ бүсээ зурж солино уу', feeMnt: 5000, area: DEMO_A_ZONE },
          // Хилгүй бүс = бусад бүх газар
          { name: 'Хотын зах', description: 'А бүсээс гадуурх газар', feeMnt: 10000 },
        ],
    // Жинхэнэ дансаа admin-аас оруулна. DEMO утга нь хуурамч.
    bank: settings.bank?.accountNumber
      ? settings.bank
      : { bankName: 'DEMO банк', accountNumber: '0000000000', accountHolder: 'DEMO эзэмшигч' },
    paymentWindowHours: settings.paymentWindowHours ?? 24,
  },
})

// Бараа
let created = 0
for (const p of products) {
  const exists = await payload.find({ collection: 'products', where: { slug: { equals: p.slug } }, limit: 1 })
  if (exists.docs.length) continue

  const png = await placeholder(p.slug.replace('demo-', '').toUpperCase(), p.color)
  const media = await payload.create({
    collection: 'media',
    data: { alt: p.title },
    file: { data: png, mimetype: 'image/png', name: `${p.slug}.png`, size: png.length },
  })

  await payload.create({
    collection: 'products',
    data: {
      title: p.title,
      slug: p.slug,
      status: 'published',
      category: catIds.get(p.category) as number,
      audience: p.audience ?? 'unisex',
      franchise: p.franchise,
      priceMnt: p.priceMnt,
      licensed: p.licensed ?? false,
      images: [{ image: media.id }],
      sizeGuide: p.sizeGuide ? (guideIds.get(p.sizeGuide) as number) : undefined,
      options: p.options?.map((o) => ({
        name: o.name,
        values: o.values.map((v) =>
          Array.isArray(v) ? { value: v[0], priceDeltaMnt: v[1] } : { value: v },
        ),
      })),
    },
  })
  created++
}

payload.logger.info(
  `Seed: ${catIds.size} ангилал, ${guideIds.size} хэмжээний хүснэгт, ${created} шинэ бараа`,
)
process.exit(0)
