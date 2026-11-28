// Зөвхөн сервер талд (server component) ашиглана.
import { getPayload } from 'payload'
import { cache } from 'react'

import config from '@/payload.config'

/** Дэлгүүрийн тохиргоо. Нэг хүсэлтэд (footer + хуудас) нэг л удаа уншина. */
export const getStoreSettings = cache(async () => {
  const payload = await getPayload({ config: await config })
  return payload.findGlobal({ slug: 'store-settings', depth: 0 })
})

/** Холбоо барих мэдээлэл байгаа эсэх */
export const hasContact = (c: Awaited<ReturnType<typeof getStoreSettings>>['contact']) =>
  Boolean(c?.phone || c?.email || c?.facebookUrl || c?.instagramUrl)

/** "9911 2233" → "tel:+97699112233" */
export const telHref = (phone: string) => {
  const digits = phone.replace(/\D/g, '')
  return digits.length === 8 ? `tel:+976${digits}` : `tel:${digits}`
}
