// Координатаас хаяг гаргах (OpenStreetMap Nominatim). Зөвхөн сервер талд дуудна.
// Nominatim-ийн дүрэм: секундэд 1-ээс ихгүй хүсэлт, програмаа таних User-Agent, үр дүнг cache хийх.
// https://operations.osmfoundation.org/policies/nominatim/

import { UB_DISTRICTS } from './mongolia'

export type AddressGuess = {
  /** UB_DISTRICTS-ийн нэг (жишээ: "Сүхбаатар") */
  district?: string
  /** "3" гэх мэт. OSM-д ховор байдаг */
  khoroo?: string
  /** Гудамж, байр/хотхон, хороолол. Орц, давхар, тоот байхгүй */
  address?: string
}

type NominatimAddress = Record<string, string | undefined>

const USER_AGENT = 'anime-shop-checkout/1.0 (address autofill)'
const MIN_INTERVAL_MS = 1100
const CACHE_MAX = 500

const cache = new Map<string, AddressGuess>()
let lastCall = 0
let queue: Promise<unknown> = Promise.resolve()

/** "Сүхбаатар дүүрэг" → "Сүхбаатар" (жагсаалтад байвал) */
function matchDistrict(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const name = raw.replace(/\s*дүүрэг$/i, '').trim().toLowerCase()
  return UB_DISTRICTS.find((d) => d.toLowerCase() === name)
}

/** "3-р хороо", "3 дугаар хороо", "3-р хороо, ..." → "3" */
function findKhoroo(a: NominatimAddress): string | undefined {
  for (const v of Object.values(a)) {
    const m = v?.match(/(\d{1,2})\s*-?\s*(?:р|дугаар|дүгээр)?\s*хороо/i)
    if (m) return m[1]
  }
  return undefined
}

/** Nominatim-ийн address объектоос дүүрэг, хороо, хаягийн мөрийг гаргана */
export function parseNominatim(a: NominatimAddress): AddressGuess {
  const district = matchDistrict(a.city_district) ?? matchDistrict(a.district) ?? matchDistrict(a.county)
  const khoroo = findKhoroo(a)
  // Нарийнаас ерөнхий рүү: байрны дугаар + гудамж, байр/хотхоны нэр, хороолол
  const street = [a.road, a.house_number].filter(Boolean).join(' ')
  const place = a.building ?? a.amenity ?? a.residential ?? a.shop ?? a.office ?? a.historic
  const area = a.neighbourhood ?? a.quarter ?? a.suburb
  const parts = [...new Set([place, street, area].filter((x): x is string => !!x && !/хороо/i.test(x)))]
  return {
    ...(district ? { district } : {}),
    ...(khoroo ? { khoroo } : {}),
    ...(parts.length ? { address: parts.join(', ').slice(0, 200) } : {}),
  }
}

/** Бүх хүсэлтийг дараалуулж, хооронд нь дор хаяж 1.1 секунд хүлээнэ */
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_INTERVAL_MS - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastCall = Date.now()
    return fn()
  })
  queue = run.catch(() => undefined)
  return run
}

export async function reverseGeocode(lat: number, lng: number): Promise<AddressGuess | null> {
  // ~10 м нарийвчлалаар cache хийнэ: ойрхон цэгүүд дахин хүсэлт явуулахгүй
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`
  const hit = cache.get(key)
  if (hit) return hit

  const url =
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=mn` +
    `&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`
  try {
    const data = await throttled(async () => {
      const res = await fetch(url, {
        headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as { address?: NominatimAddress; error?: string }
    })
    if (!data.address) return null
    const guess = parseNominatim(data.address)
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
    cache.set(key, guess)
    return guess
  } catch {
    return null
  }
}
