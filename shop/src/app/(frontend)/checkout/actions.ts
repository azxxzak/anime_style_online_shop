'use server'

import { randomBytes, randomInt } from 'crypto'
import { getPayload } from 'payload'

import { isInUbArea, type LatLng, osmLink, usesMap, zoneForPoint } from '@/lib/geo'
import { khorooCount, normalizePhone, UB_DISTRICTS } from '@/lib/mongolia'
import { resolveUnitPrice, selectionLabel, type Selection } from '@/lib/options'
import { getCustomer } from '@/lib/customerAuth'
import { clientIp, expireStaleOrders, rateLimit } from '@/lib/orders'
import config from '@/payload.config'

export type CheckoutInput = {
  items: { productId: number | string; options: Selection; qty: number }[]
  name: string
  phone: string
  zoneId: string
  /** Газрын зургаар сонгосон байршил. Бүс хилтэй үед заавал */
  location?: { lat: number; lng: number } | null
  district: string
  khoroo: string
  address: string
  note: string
  /** Bot-д зориулсан хоосон талбар. Хүн бөглөхгүй */
  website?: string
}

export type CheckoutResult =
  | { ok: true; code: string; token: string }
  | { ok: false; error: string; fieldErrors?: Partial<Record<keyof CheckoutInput, string>> }

const MAX_LINES = 50
const MAX_PENDING_PER_PHONE = 3
const ORDERS_PER_IP = { max: 5, windowMs: 10 * 60_000 } // 10 минутад 5 захиалга

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 0/O, 1/I-г андуурахгүйн тулд хассан

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function isSelection(v: unknown): v is Selection {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const entries = Object.entries(v)
  return (
    entries.length <= 3 &&
    entries.every(([k, x]) => k.length <= 60 && typeof x === 'string' && x.length <= 60)
  )
}

function newCode(): string {
  let s = ''
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return `AS-${s}`
}

export async function placeOrder(raw: CheckoutInput): Promise<CheckoutResult> {
  // Энэ функцийг browser-оос шууд дуудаж болох тул ирсэн бүх утгыг шалгана
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Захиалга үүсгэж чадсангүй.' }
  if (str(raw.website, 200)) return { ok: false, error: 'Захиалга үүсгэж чадсангүй.' }
  if (!rateLimit(`order:${await clientIp()}`, ORDERS_PER_IP.max, ORDERS_PER_IP.windowMs)) {
    return { ok: false, error: 'Хэт олон захиалга илгээлээ. Хэдэн минутын дараа дахин оролдоно уу.' }
  }

  const name = str(raw.name, 80)
  const phone = normalizePhone(str(raw.phone, 30))
  const district = str(raw.district, 40)
  const khoroo = str(raw.khoroo, 40)
  const address = str(raw.address, 500)
  const note = str(raw.note, 500)
  const zoneId = str(raw.zoneId, 100)

  const fieldErrors: NonNullable<Extract<CheckoutResult, { ok: false }>['fieldErrors']> = {}
  if (name.length < 2) fieldErrors.name = 'Нэрээ бичнэ үү'
  if (!phone) fieldErrors.phone = '8 оронтой утасны дугаар бичнэ үү'
  if (!(UB_DISTRICTS as readonly string[]).includes(district)) fieldErrors.district = 'Дүүргээ сонгоно уу'
  // Хороо заавал биш. Бөглөсөн бол тухайн дүүргийн хорооны дугаар байх ёстой
  else if (khoroo && !(/^\d{1,2}$/.test(khoroo) && Number(khoroo) >= 1 && Number(khoroo) <= khorooCount(district))) {
    fieldErrors.khoroo = 'Хороогоо жагсаалтаас сонгоно уу'
  }
  if (address.length < 5) fieldErrors.address = 'Хаягаа дэлгэрэнгүй бичнэ үү'

  const loc = raw.location
  const location: LatLng | null =
    loc && typeof loc === 'object' && typeof loc.lat === 'number' && typeof loc.lng === 'number'
      ? { lat: loc.lat, lng: loc.lng }
      : null

  const items = Array.isArray(raw.items) ? raw.items.slice(0, MAX_LINES + 1) : []
  const itemsValid =
    items.length > 0 &&
    items.length <= MAX_LINES &&
    items.every(
      (i) =>
        i &&
        (typeof i.productId === 'number' || (typeof i.productId === 'string' && i.productId.length <= 40)) &&
        isSelection(i.options) &&
        Number.isInteger(i.qty) &&
        i.qty >= 1 &&
        i.qty <= 99,
    )
  if (!itemsValid) return { ok: false, error: 'Сагс хоосон эсвэл буруу байна. Сагсаа шалгана уу.' }

  const payload = await getPayload({ config: await config })
  const settings = await payload.findGlobal({ slug: 'store-settings', depth: 0 })
  const zones = settings.deliveryZones ?? []
  let zone: (typeof zones)[number] | undefined
  if (usesMap(zones)) {
    // Бүсийг хэрэглэгчийн сонголтоор биш, тавьсан цэгээр сервер өөрөө тодорхойлно
    if (!location) fieldErrors.location = 'Газрын зураг дээр хүргэлтийн байршлаа тэмдэглэнэ үү'
    else if (!isInUbArea(location)) fieldErrors.location = 'Улаанбаатар дотор байршил сонгоно уу'
    else {
      zone = zoneForPoint(zones, location) ?? undefined
      if (!zone) fieldErrors.location = 'Энэ байршилд одоогоор хүргэлт хийхгүй'
    }
  } else {
    zone = zones.find((z) => z.id === zoneId)
    if (!zone) fieldErrors.zoneId = 'Хүргэлтийн бүсээ сонгоно уу'
  }
  if (Object.keys(fieldErrors).length) {
    return { ok: false, error: 'Мэдээллээ шалгана уу.', fieldErrors }
  }

  // Үнийг зөвхөн DB-ийн нийтлэгдсэн бараанаас тооцно
  const ids = [...new Set(items.map((i) => i.productId))]
  const { docs: products } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: ids } }, { status: { equals: 'published' } }] },
    limit: ids.length,
    depth: 0,
    select: { title: true, priceMnt: true, options: true },
  })
  const byId = new Map(products.map((p) => [String(p.id), p]))

  const lines = []
  for (const i of items) {
    const p = byId.get(String(i.productId))
    const unit = p ? resolveUnitPrice(p, i.options) : null
    if (!p || unit === null) {
      return { ok: false, error: 'Сагсанд худалдаанд байхгүй бараа байна. Сагсаа шалгана уу.' }
    }
    lines.push({
      product: p.id,
      title: p.title,
      optionsLabel: selectionLabel(p, i.options) || undefined,
      options: i.options,
      unitPriceMnt: unit,
      qty: i.qty,
      lineTotalMnt: unit * i.qty,
    })
  }

  const subtotalMnt = lines.reduce((s, l) => s + l.lineTotalMnt, 0)
  const deliveryFeeMnt = zone!.feeMnt
  const hours = settings.paymentWindowHours ?? 24
  const token = randomBytes(24).toString('base64url')

  await expireStaleOrders(payload)

  // Нэг дугаар дээр төлөгдөөгүй захиалга хуримтлагдахаас сэргийлнэ
  const pendingForPhone = await payload.count({
    collection: 'orders',
    where: { and: [{ customerPhone: { equals: phone } }, { status: { equals: 'pending_payment' } }] },
  })
  if (pendingForPhone.totalDocs >= MAX_PENDING_PER_PHONE) {
    return {
      ok: false,
      error: `Энэ дугаар дээр төлөгдөөгүй ${pendingForPhone.totalDocs} захиалга байна. Эхлээд тэдгээрийг төлнө үү.`,
    }
  }

  const customer = await getCustomer()

  // Код давхцах магадлал маш бага ч давхцвал дахин оролдоно
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode()
    const taken = await payload.count({ collection: 'orders', where: { code: { equals: code } } })
    if (taken.totalDocs > 0) continue
    await payload.create({
      collection: 'orders',
      data: {
        code,
        accessToken: token,
        ...(customer ? { customer: customer.id } : {}),
        status: 'pending_payment',
        expiresAt: new Date(Date.now() + hours * 3600_000).toISOString(),
        items: lines,
        subtotalMnt,
        deliveryFeeMnt,
        totalMnt: subtotalMnt + deliveryFeeMnt,
        customerName: name,
        customerPhone: phone!,
        deliveryZone: zone!.name,
        district,
        khoroo: khoroo || undefined,
        address,
        customerNote: note || undefined,
        ...(location && usesMap(zones)
          ? { lat: location.lat, lng: location.lng, mapLink: osmLink(location) }
          : {}),
      },
    })
    return { ok: true, code, token }
  }
  return { ok: false, error: 'Захиалга үүсгэж чадсангүй. Дахин оролдоно уу.' }
}
