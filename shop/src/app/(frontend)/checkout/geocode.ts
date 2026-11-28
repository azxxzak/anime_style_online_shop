'use server'

import { isInUbArea } from '@/lib/geo'
import { clientIp, rateLimit } from '@/lib/orders'
import { type AddressGuess, reverseGeocode } from '@/lib/reverseGeocode'

/**
 * Газрын зураг дээр сонгосон цэгээс дүүрэг, хаягийг санал болгоно.
 * Зөвхөн Улаанбаатарын орчмын цэг, нэг IP-ээс 10 минутад 40 хүртэл (бусдын төлөө Nominatim-ийг ачаалахгүй).
 */
export async function suggestAddress(lat: unknown, lng: unknown): Promise<AddressGuess | null> {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null
  }
  if (!isInUbArea({ lat, lng })) return null
  if (!rateLimit(`geocode:${await clientIp()}`, 40, 10 * 60_000)) return null
  return reverseGeocode(lat, lng)
}
