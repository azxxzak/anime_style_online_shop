// Taobao импортын өгөгдлийг шалгаж, цэвэрлэнэ. Сервер болон admin form хоёулаа ашиглана.

/**
 * value: дэлгүүрт харагдах (монгол) утга, original: Taobao-гийн хятад SKU (захиалахад хэрэгтэй),
 * image: тухайн өнгө, загварын зураг (alicdn холбоос)
 */
export type ImportOptionValue = { value: string; priceCny?: number; original?: string; image?: string }
export type ImportOption = { name: string; values: ImportOptionValue[] }

/** Хэмжээний хүснэгт: эхний багана нь хэмжээ (S, M, 28 ...), бусад нь хэмжилт */
export type SizeTable = { columns: string[]; rows: string[][] }

export type TaobaoImportInput = {
  url: string
  title: string
  priceCny: number
  images: string[]
  options?: ImportOption[]
  seller?: string
  /** Монгол нэр. Хоосон бол эх нэрийг ашиглана */
  titleMn?: string
  categoryId?: number | string | null
  cargoMnt?: number | null
}

export type ParsedImport = {
  canonicalUrl: string
  itemId: string
  title: string
  titleMn: string
  priceCny: number
  images: string[]
  options: ImportOption[]
  seller: string
  categoryId: number | string | null
  cargoMnt: number | null
  sizeTable: SizeTable | null
  /** "图文详情" хэсгийн материал, хэмжилтийн зургууд */
  detailImages: string[]
}

const ALLOWED_HOSTS = ['taobao.com', 'tmall.com', 'tmall.hk', '1688.com']
const MAX_IMAGES = 10
export const MAX_DETAIL_IMAGES = 30

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const hostAllowed = (host: string, list: string[]) =>
  list.some((h) => host === h || host.endsWith(`.${h}`))

/**
 * Барааны холбоосоос ID-г гаргаж, tracking параметргүй цэвэр холбоос буцаана.
 * (Хуулсан холбоосонд spm, хэрэглэгчийн session зэрэг илүү параметр байдаг.)
 */
export function canonicalItem(rawUrl: string): { url: string; itemId: string } | null {
  let u: URL
  try {
    u = new URL(rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl)
  } catch {
    return null
  }
  if (!hostAllowed(u.hostname, ALLOWED_HOSTS)) return null
  if (u.hostname.endsWith('1688.com')) {
    const m = u.pathname.match(/offer\/(\d{5,20})/)
    return m ? { url: `https://detail.1688.com/offer/${m[1]}.html`, itemId: `1688-${m[1]}` } : null
  }
  const id = u.searchParams.get('id')
  if (!id || !/^\d{5,20}$/.test(id)) return null
  const tmall = u.hostname.includes('tmall')
  return {
    url: tmall
      ? `https://detail.tmall.com/item.htm?id=${id}`
      : `https://item.taobao.com/item.htm?id=${id}`,
    itemId: id,
  }
}

/**
 * Зөвхөн Alibaba-гийн зургийн CDN (alicdn.com)-ийн https холбоосыг зөвшөөрнө.
 * Сервер эдгээрийг татдаг тул дотоод сүлжээ рүү хүсэлт явуулахаас (SSRF) сэргийлнэ.
 * "_60x60.jpg", "_.webp" зэрэг жижиг хувилбарын дагаврыг хасаж эх зургийг авна.
 */
export function normalizeImageUrl(raw: string): string | null {
  let u: URL
  try {
    u = new URL(raw.startsWith('//') ? `https:${raw}` : raw)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  if (!hostAllowed(u.hostname, ['alicdn.com'])) return null
  u.protocol = 'https:'
  u.search = ''
  u.hash = ''
  u.pathname = u.pathname.replace(/(\.(?:jpe?g|png|gif|webp))(?:[._].*)?$/i, '$1')
  return u.toString()
}

// Taobao-гийн түгээмэл сонголтын нэрийг монгол болгоно. Байхгүй нэрийг хэвээр үлдээж, admin засна.
// Нэрний эхлэлээр таньна: "尺码82%买家认为尺码标准" гэх мэт тайлбар наалдсан ч Хэмжээ болно
const OPTION_NAMES: [RegExp, string][] = [
  [/^(颜色分类|颜色|色彩|配色|主要颜色)/, 'Өнгө'],
  [/^(尺码|尺寸|鞋码|大小|码数|参考身高)/, 'Хэмжээ'],
  [/^(适用型号|手机型号|型号|机型)/, 'Утас'],
  [/^(规格|款式|套餐|版本)/, 'Загвар'],
  [/^(角色|人物|图案)/, 'Дүр'],
]
// Сонголтын утга биш, Taobao-гийн тэмдэглэгээ (жишээ: "мянган хүн сагсалсан")
const BADGE_VALUES = /^(千人加购|热销|热卖|推荐|新品|爆款|即将售罄|缺货|已选|库存紧张|\d+人(加购|已买))$/

export function translateOptionName(name: string): string {
  const n = name.trim().replace(/[:：]$/, '')
  return OPTION_NAMES.find(([re]) => re.test(n))?.[1] ?? n
}

/**
 * Сонголтуудыг цэгцэлнэ: утга нь текст эсвэл {value, priceCny} байж болно,
 * нэрийг орчуулна, ижил нэртэй бүлгийг нэгтгэнэ, давхар утга болон тэмдэглэгээг хасна.
 */
export function normalizeOptions(raw: unknown): ImportOption[] {
  const groups = new Map<string, ImportOption>()
  for (const o of Array.isArray(raw) ? raw.slice(0, 10) : []) {
    const oo = (o ?? {}) as Record<string, unknown>
    const name = translateOptionName(str(oo.name, 30))
    if (!name) continue
    const group = groups.get(name) ?? { name, values: [] }
    for (const v of Array.isArray(oo.values) ? oo.values.slice(0, 60) : []) {
      const vv = typeof v === 'string' ? { value: v } : ((v ?? {}) as Record<string, unknown>)
      const value = str(vv.value, 60)
      if (!value || BADGE_VALUES.test(value) || group.values.some((x) => x.value === value)) continue
      const p = typeof vv.priceCny === 'number' && vv.priceCny > 0 ? vv.priceCny : undefined
      const original = str(vv.original, 60)
      const image = typeof vv.image === 'string' ? normalizeImageUrl(vv.image.trim()) : null
      group.values.push({
        value,
        ...(p ? { priceCny: p } : {}),
        ...(original && original !== value ? { original } : {}),
        ...(image ? { image } : {}),
      })
    }
    groups.set(name, group)
  }
  return [...groups.values()]
    .filter((g) => g.values.length > 0)
    .slice(0, 3)
    .map((g) => ({ ...g, values: g.values.slice(0, 40) }))
}

// Хэмжээний хүснэгтийн баганын нэрс. Урт нэрийг түрүүлж шалгана (裤侧长 > 裤长 > 长).
const SIZE_HEADERS: [RegExp, string][] = [
  [/^(尺码|尺寸|码数|码|号型|鞋码)$/, 'Хэмжээ'],
  [/^(腰围|腰)/, 'Бүсэлхий (см)'],
  [/^(臀围|臀)/, 'Ташаа (см)'],
  [/^(大腿围|腿围)/, 'Гуя (см)'],
  [/^(裤侧长|裤长|外侧长)/, 'Өмдний урт (см)'],
  [/^(前裆|裆)/, 'Ёроол (см)'],
  [/^(脚口|裤口)/, 'Шуумаг (см)'],
  [/^(胸围|胸)/, 'Цээж (см)'],
  [/^(衣长|后中长|长度)/, 'Урт (см)'],
  [/^(肩宽|肩)/, 'Мөр (см)'],
  [/^(袖长|袖)/, 'Ханцуй (см)'],
  [/^(下摆)/, 'Доод өргөн (см)'],
  [/^(脚长|内长)/, 'Хөлийн урт (см)'],
  [/^(脚宽)/, 'Хөлийн өргөн (см)'],
  [/^(身高|适合身高|建议身高)/, 'Өндөр (см)'],
  [/^(体重|建议体重)/, 'Жин (кг)'],
  [/^(欧码|EU)/i, 'EU'],
]

export function translateSizeHeader(h: string): string {
  const t = h.trim().replace(/[（(]\s*cm\s*[)）]$/i, '').trim()
  return SIZE_HEADERS.find(([re]) => re.test(t))?.[1] ?? h.trim()
}

/**
 * Хэмжээний хүснэгтийг шалгаж цэгцэлнэ: 2-10 багана, 1-40 мөр.
 * Таслалыг хасна (SizeGuides нь таслалаар хадгалдаг). Буруу бол null.
 */
export function normalizeSizeTable(raw: unknown): SizeTable | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { columns?: unknown; rows?: unknown }
  const cell = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
    .replace(/[,，]/g, ' ')
    .trim()
    .slice(0, 24)
  const columns = (Array.isArray(r.columns) ? r.columns : []).slice(0, 10).map(cell).map(translateSizeHeader)
  if (columns.length < 2 || columns.some((c) => !c)) return null
  const rows = (Array.isArray(r.rows) ? r.rows : [])
    .slice(0, 40)
    .filter(Array.isArray)
    .map((row) => columns.map((_, i) => cell((row as unknown[])[i])))
    .filter((row) => row[0] && row.slice(1).some(Boolean))
  return rows.length ? { columns, rows } : null
}

/** SKU тэмдэглэл: "Өнгө: Хар (намар-өвөл) = 黑色（秋冬款）" мөрүүд. Орчуулаагүй утгыг алгасна. */
export function skuNotesFor(options: ImportOption[]): string {
  return options
    .flatMap((o) => o.values.filter((v) => v.original).map((v) => `${o.name}: ${v.value} = ${v.original}`))
    .join('\n')
}

/** Admin form-д засварлах текст: мөр бүр "a | b | c" */
export const sizeTableToText = (t: SizeTable | null) =>
  t ? [t.columns, ...t.rows].map((r) => r.join(' | ')).join('\n') : ''

export function parseSizeTableText(s: string): SizeTable | null {
  const lines = s
    .split('\n')
    .map((l) => l.split(l.includes('|') ? '|' : /\t|\s{2,}/).map((c) => c.trim()))
    .filter((l) => l.some(Boolean))
  if (lines.length < 2) return null
  return normalizeSizeTable({ columns: lines[0], rows: lines.slice(1) })
}

/**
 * Taobao хуудсан дээрх барааны бус зургуудыг (icon, сэтгэгдлийн зураг) ялгана.
 * Зөвхөн хуулсан өгөгдлийг цэвэрлэхэд хэрэглэнэ: admin гараар нэмсэн зургийг хасахгүй.
 */
export function isLikelyProductImage(url: string): boolean {
  return !/-tps-\d+-\d+\.|-rate\.|tbbala|\/tfs\/|avatar/i.test(url)
}

export function parseImport(raw: unknown): { ok: true; data: ParsedImport } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Өгөгдөл буруу байна' }
  const r = raw as Record<string, unknown>

  const item = canonicalItem(str(r.url, 2000))
  if (!item) return { ok: false, error: 'Taobao, Tmall эсвэл 1688-ын барааны холбоос оруулна уу (id=... агуулсан)' }

  const title = str(r.title, 200)
  if (!title) return { ok: false, error: 'Барааны нэр хоосон байна' }

  const priceCny = typeof r.priceCny === 'number' ? r.priceCny : Number.parseFloat(str(r.priceCny, 20))
  if (!Number.isFinite(priceCny) || priceCny <= 0 || priceCny > 100_000) {
    return { ok: false, error: 'Үнийг юаниар (¥) зөв оруулна уу' }
  }

  const images = [
    ...new Set(
      (Array.isArray(r.images) ? r.images : [])
        .map((x) => (typeof x === 'string' ? normalizeImageUrl(x.trim()) : null))
        .filter((x): x is string => !!x),
    ),
  ].slice(0, MAX_IMAGES)
  if (images.length === 0) {
    return { ok: false, error: 'alicdn.com-ийн зургийн холбоос дор хаяж нэгийг оруулна уу' }
  }

  const options = normalizeOptions(r.options)

  const cargo = typeof r.cargoMnt === 'number' && r.cargoMnt >= 0 ? r.cargoMnt : null
  const cat = r.categoryId
  return {
    ok: true,
    data: {
      canonicalUrl: item.url,
      itemId: item.itemId,
      title,
      titleMn: str(r.titleMn, 200),
      priceCny,
      images,
      options,
      seller: str(r.seller, 100),
      categoryId: typeof cat === 'number' || (typeof cat === 'string' && /^\w{1,40}$/.test(cat)) ? cat : null,
      cargoMnt: cargo,
      sizeTable: normalizeSizeTable(r.sizeTable),
      detailImages: [
        ...new Set(
          (Array.isArray(r.detailImages) ? r.detailImages : [])
            .map((x) => (typeof x === 'string' ? normalizeImageUrl(x.trim()) : null))
            .filter((x): x is string => !!x && !images.includes(x)),
        ),
      ].slice(0, MAX_DETAIL_IMAGES),
    },
  }
}
