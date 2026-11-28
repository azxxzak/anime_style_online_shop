import 'server-only'

import { timingSafeEqual } from 'crypto'
import { headers } from 'next/headers'
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'

/**
 * Хугацаа нь дууссан, төлөгдөөгүй захиалгыг цуцална.
 * Зөвхөн checkout дээр, нэг удаад 100 хүртэл захиалгаар дуудна
 * (захиалгын хуудас үзэх бүрт DB руу бичихгүй).
 */
export async function expireStaleOrders(payload: Payload): Promise<void> {
  await payload.update({
    collection: 'orders',
    where: {
      and: [
        { status: { equals: 'pending_payment' } },
        { expiresAt: { less_than: new Date().toISOString() } },
      ],
    },
    data: { status: 'cancelled' },
    limit: 100,
    depth: 0,
  })
}

/** Төлөгдөөгүй бөгөөд хугацаа нь дууссан эсэх (DB-д цуцлагдаагүй байсан ч) */
export function isExpired(order: Pick<Order, 'status' | 'expiresAt'>): boolean {
  return (
    order.status === 'pending_payment' &&
    !!order.expiresAt &&
    new Date(order.expiresAt).getTime() < Date.now()
  )
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

/** Код болон нууц түлхүүр хоёулаа таарвал л захиалгыг буцаана */
export async function findOrderForCustomer(
  payload: Payload,
  code: unknown,
  token: unknown,
): Promise<Order | null> {
  if (typeof code !== 'string' || typeof token !== 'string' || token.length > 100) return null
  if (!/^AS-[A-Z0-9]{6}$/.test(code)) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const order = docs[0]
  if (!order?.accessToken || !safeEqual(order.accessToken, token)) return null
  return order
}

/** Нэвтэрсэн хэрэглэгчийн өөрийн захиалга бол токенгүйгээр буцаана */
export async function findOrderForAccount(
  payload: Payload,
  code: unknown,
  customerId: number,
): Promise<Order | null> {
  if (typeof code !== 'string' || !/^AS-[A-Z0-9]{6}$/.test(code)) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { and: [{ code: { equals: code } }, { customer: { equals: customerId } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

/**
 * Хурд хязгаарлахад хэрэглэх IP.
 * X-Forwarded-For-ийн эхний утгыг хэрэглэгч өөрөө бичиж илгээж болно (хуурамч IP-ээр хязгаарлалтыг тойрно).
 * Иймд итгэмжлэгдсэн proxy-ийн нэмсэн утгыг баруунаас нь уншина: TRUST_PROXY_HOPS = дараалсан proxy-ийн тоо
 * (анхдагч 1: nginx/Vercel гэх мэт нэг proxy). Proxy-гүйгээр шууд ил гаргавал IP-д итгэх аргагүй.
 */
export async function clientIp(): Promise<string> {
  const h = await headers()
  const hops = Math.max(1, Number(process.env.TRUST_PROXY_HOPS) || 1)
  const chain = (h.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return chain[chain.length - hops] || chain[0] || h.get('x-real-ip') || 'unknown'
}

// ───────── Энгийн хурд хязгаарлагч ─────────
// Санах ойд хадгалдаг тул нэг серверт л ажиллана. Олон instance-д Redis гэх мэт хэрэгтэй.
const hits = new Map<string, number[]>()

/** windowMs хугацаанд max-аас олон удаа дуудвал false буцаана */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  if (recent.length >= max) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 10_000) {
    // Санах ой хэт өсөхөөс сэргийлж хамгийн хуучныг устгана
    for (const k of [...hits.keys()].slice(0, 5_000)) hits.delete(k)
  }
  return true
}
