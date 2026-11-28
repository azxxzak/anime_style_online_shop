import 'server-only'

import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import { CUSTOMER_SESSION_SECONDS } from '@/collections/Customers'
import type { Customer } from '@/payload-types'
import config from '@/payload.config'

// Admin-ийн "payload-token"-оос тусдаа cookie: дэлгүүрт нэвтрэх нь admin panel-ийн нэвтрэлтийг дарахгүй,
// мөн Payload REST API энэ cookie-г уншдаггүй тул хэрэглэгч зөвхөн манай server action-оор л үйлдэл хийнэ.
export const CUSTOMER_COOKIE = 'shop-session'

export type SessionCustomer = Pick<Customer, 'id' | 'name' | 'username'> & { sid?: string }

/** Одоогийн нэвтэрсэн хэрэглэгч (нэг request дотор нэг л удаа шалгана) */
export const getCustomer = cache(async (): Promise<SessionCustomer | null> => {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value
  if (!token || token.length > 4000) return null
  const payload = await getPayload({ config: await config })
  try {
    const { user } = await payload.auth({ headers: new Headers({ authorization: `JWT ${token}` }) })
    if (!user || user.collection !== 'customers') return null
    // _sid: энэ токены session-ийн id (Payload useSessions). Гарахад устгана
    const sid = (user as { _sid?: unknown })._sid
    return { id: user.id, name: user.name, username: user.username, sid: typeof sid === 'string' ? sid : undefined }
  } catch {
    return null
  }
})

export async function setCustomerCookie(token: string): Promise<void> {
  ;(await cookies()).set(CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: CUSTOMER_SESSION_SECONDS,
  })
}

export async function clearCustomerCookie(): Promise<void> {
  ;(await cookies()).delete(CUSTOMER_COOKIE)
}

/** Нэвтрэлтийн дараа буцах хаяг: зөвхөн энэ сайтын дотоод зам */
export function safeNext(next: unknown, fallback = '/account'): string {
  if (typeof next !== 'string' || next.length > 300 || !next.startsWith('/')) return fallback
  // Browser таб, мөр шилжүүлэг, "\\"-ийг хасаж/сольж "/\t/evil.com" → "//evil.com" болгодог
  if (/[\x00-\x1f\x7f\\]/.test(next)) return fallback
  let url: URL
  try {
    url = new URL(next, 'https://shop.invalid')
  } catch {
    return fallback
  }
  if (url.origin !== 'https://shop.invalid') return fallback
  const path = url.pathname + url.search + url.hash
  if (path.startsWith('/account/login') || path.startsWith('/account/register')) return fallback
  return path
}
