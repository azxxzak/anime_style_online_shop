'use server'

import { redirect } from 'next/navigation'
import { getPayload, type Payload } from 'payload'

import {
  clearCustomerCookie,
  getCustomer,
  safeNext,
  setCustomerCookie,
} from '@/lib/customerAuth'
import { normalizePhone } from '@/lib/mongolia'
import { clientIp, findOrderForCustomer, rateLimit } from '@/lib/orders'
import config from '@/payload.config'

export type AuthField = 'name' | 'phone' | 'password'
export type AuthState = {
  error?: string
  fieldErrors?: Partial<Record<AuthField, string>>
  /** Алдаа гарсан үед бичсэнийг нь буцааж харуулна (нууц үгээс бусад) */
  values?: { name?: string; phone?: string }
} | null

const PASSWORD_MIN = 8
const PASSWORD_MAX = 128
const MAX_CLAIM = 20

const text = (form: FormData, key: string, max: number) => {
  const v = form.get(key)
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}
// Нууц үгийг trim хийхгүй, таслахгүй: хэрэглэгчийн бичсэн яг тэр утга
const secret = (form: FormData, key: string) => {
  const v = form.get(key)
  return typeof v === 'string' ? v : ''
}

/**
 * Энэ browser-т хадгалсан зочин захиалгуудыг (код + нууц түлхүүр) бүртгэлд нэмнэ.
 * Түлхүүр таарсан, өөр бүртгэлд ороогүй, бүртгэлийн утастай ижил дугаараар хийсэн захиалгыг л авна:
 * олуулаа хэрэглэдэг утас, компьютер дээр өмнөх хүний захиалга дараагийн хүний бүртгэлд орохгүй.
 */
async function claimGuestOrders(
  payload: Payload,
  customerId: number,
  phone: string,
  raw: FormDataEntryValue | null,
) {
  if (typeof raw !== 'string' || raw.length > 10_000) return
  let list: unknown
  try {
    list = JSON.parse(raw)
  } catch {
    return
  }
  if (!Array.isArray(list)) return
  for (const o of list.slice(0, MAX_CLAIM)) {
    if (!o || typeof o !== 'object') continue
    const { code, token } = o as { code?: unknown; token?: unknown }
    const order = await findOrderForCustomer(payload, code, token)
    if (order && !order.customer && order.customerPhone === phone) {
      await payload.update({ collection: 'orders', id: order.id, data: { customer: customerId }, depth: 0 })
    }
  }
}

async function startSession(payload: Payload, phone: string, password: string): Promise<number> {
  const res = await payload.login({ collection: 'customers', data: { username: phone, password } })
  if (!res.token || !res.user) throw new Error('no token')
  await setCustomerCookie(res.token)
  return res.user.id
}

export async function register(_prev: AuthState, form: FormData): Promise<AuthState> {
  const name = text(form, 'name', 80)
  const rawPhone = text(form, 'phone', 30)
  const phone = normalizePhone(rawPhone)
  const password = secret(form, 'password')
  const values = { name, phone: rawPhone }

  const fieldErrors: NonNullable<NonNullable<AuthState>['fieldErrors']> = {}
  if (name.length < 2) fieldErrors.name = 'Нэрээ бичнэ үү'
  if (!phone) fieldErrors.phone = '8 оронтой утасны дугаар бичнэ үү'
  if (password.length < PASSWORD_MIN) fieldErrors.password = `Дор хаяж ${PASSWORD_MIN} тэмдэгт`
  else if (password.length > PASSWORD_MAX) fieldErrors.password = `${PASSWORD_MAX}-аас ихгүй тэмдэгт`
  if (Object.keys(fieldErrors).length) return { error: 'Мэдээллээ шалгана уу.', fieldErrors, values }

  // IP тус бүрээр, мөн нийтдээ (IP-г хуурсан ч бөөнөөр нь дугаар эзлэхгүй)
  if (!rateLimit(`register:${await clientIp()}`, 5, 60 * 60_000) || !rateLimit('register:all', 60, 60 * 60_000)) {
    return { error: 'Хэт олон бүртгэл үүсгэлээ. Дараа дахин оролдоно уу.', values }
  }

  const payload = await getPayload({ config: await config })
  const taken = await payload.count({ collection: 'customers', where: { username: { equals: phone } } })
  if (taken.totalDocs > 0) {
    return {
      error: 'Энэ дугаараар бүртгэл аль хэдийн байна. Нэвтэрнэ үү.',
      fieldErrors: { phone: 'Бүртгэлтэй дугаар' },
      values,
    }
  }

  try {
    await payload.create({ collection: 'customers', data: { name, username: phone!, password } })
    const id = await startSession(payload, phone!, password)
    await claimGuestOrders(payload, id, phone!, form.get('localOrders'))
  } catch {
    return { error: 'Бүртгэл үүсгэж чадсангүй. Дахин оролдоно уу.', values }
  }
  redirect(safeNext(form.get('next')))
}

export async function login(_prev: AuthState, form: FormData): Promise<AuthState> {
  const rawPhone = text(form, 'phone', 30)
  const phone = normalizePhone(rawPhone)
  const password = secret(form, 'password')
  const values = { phone: rawPhone }

  if (!phone || !password || password.length > PASSWORD_MAX) {
    return {
      error: 'Утасны дугаар, нууц үгээ бичнэ үү.',
      fieldErrors: {
        ...(!phone ? { phone: '8 оронтой утасны дугаар' } : {}),
        ...(!password ? { password: 'Нууц үгээ бичнэ үү' } : {}),
      },
      values,
    }
  }
  // Нэг дугаар дээр нэг IP-ээс 10, бүх IP-ээс 30 оролдлого / 10 мин. Payload-ийн бүртгэл түгжих горимыг
  // унтраасан (бусдын дугаарыг зориуд түгжиж нэвтрүүлэхгүй байх боломж олгодог тул)
  const ip = await clientIp()
  if (
    !rateLimit(`login:${ip}`, 20, 10 * 60_000) ||
    !rateLimit(`login-phone-ip:${phone}:${ip}`, 10, 10 * 60_000) ||
    !rateLimit(`login-phone:${phone}`, 30, 10 * 60_000)
  ) {
    return { error: 'Хэт олон удаа оролдлоо. 10 минутын дараа дахин оролдоно уу.', values }
  }

  const payload = await getPayload({ config: await config })
  try {
    const id = await startSession(payload, phone, password)
    await claimGuestOrders(payload, id, phone, form.get('localOrders'))
  } catch {
    // Дугаар бүртгэлгүй эсэхийг ялгаж хэлэхгүй
    return { error: 'Утасны дугаар эсвэл нууц үг буруу байна.', values }
  }
  redirect(safeNext(form.get('next')))
}

export type PasswordField = 'current' | 'next' | 'repeat'
export type PasswordState = {
  ok?: boolean
  error?: string
  fieldErrors?: Partial<Record<PasswordField, string>>
} | null

/**
 * Нэвтэрсэн хэрэглэгч нууц үгээ солино. Одоогийн нууц үгийг шалгаад, шинийг хадгална.
 * Payload нууц үг солигдоход бүх session-ийг устгадаг тул бусад төхөөрөмж гарч,
 * энэ төхөөрөмжид шинэ нууц үгээр шинэ session нээнэ.
 */
export async function changePassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const customer = await getCustomer()
  if (!customer) redirect('/account/login?next=/account')

  const current = secret(form, 'current')
  const next = secret(form, 'next')
  const repeat = secret(form, 'repeat')

  const fieldErrors: NonNullable<NonNullable<PasswordState>['fieldErrors']> = {}
  if (!current || current.length > PASSWORD_MAX) fieldErrors.current = 'Одоогийн нууц үгээ бичнэ үү'
  if (next.length < PASSWORD_MIN) fieldErrors.next = `Дор хаяж ${PASSWORD_MIN} тэмдэгт`
  else if (next.length > PASSWORD_MAX) fieldErrors.next = `${PASSWORD_MAX}-аас ихгүй тэмдэгт`
  else if (next === current) fieldErrors.next = 'Одоогийнхоос өөр нууц үг сонгоно уу'
  if (!fieldErrors.next && repeat !== next) fieldErrors.repeat = 'Шинэ нууц үг таарахгүй байна'
  if (Object.keys(fieldErrors).length) return { error: 'Мэдээллээ шалгана уу.', fieldErrors }

  // Хулгайлсан cookie-тэй хүн одоогийн нууц үгийг таах гэж олон оролдохгүй
  if (!rateLimit(`change-pw:${customer.id}`, 5, 10 * 60_000)) {
    return { error: 'Хэт олон удаа оролдлоо. 10 минутын дараа дахин оролдоно уу.' }
  }

  const payload = await getPayload({ config: await config })
  try {
    await payload.login({ collection: 'customers', data: { username: customer.username, password: current } })
  } catch {
    return { error: 'Одоогийн нууц үг буруу байна.', fieldErrors: { current: 'Буруу нууц үг' } }
  }

  try {
    await payload.update({
      collection: 'customers',
      id: customer.id,
      data: { password: next },
      overrideAccess: true,
      depth: 0,
    })
  } catch {
    return { error: 'Нууц үг сольж чадсангүй. Дахин оролдоно уу.' }
  }
  let signedIn = true
  try {
    await startSession(payload, customer.username, next)
  } catch {
    signedIn = false
  }
  if (!signedIn) {
    // Нууц үг солигдсон ч шинэ session нээгдсэнгүй: шинэ нууц үгээрээ дахин нэвтэрнэ
    await clearCustomerCookie()
    redirect('/account/login?next=/account')
  }
  return { ok: true }
}

export async function logout(): Promise<void> {
  const customer = await getCustomer()
  if (customer?.sid) {
    // Энэ төхөөрөмжийн session-ийг серверээс устгана: хуулсан токен ч дахин ажиллахгүй
    const payload = await getPayload({ config: await config })
    const doc = await payload.db.findOne<{ id: number; sessions?: { id: string }[] } & Record<string, unknown>>({
      collection: 'customers',
      where: { id: { equals: customer.id } },
    })
    if (doc) {
      await payload.db.updateOne({
        collection: 'customers',
        id: customer.id,
        data: { ...doc, sessions: (doc.sessions ?? []).filter((s) => s.id !== customer.sid), updatedAt: null },
        returning: false,
      })
    }
  }
  await clearCustomerCookie()
  redirect('/')
}
