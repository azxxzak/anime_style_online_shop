// Хүргэлтийн бүсийн газар зүйн тооцоо. Сервер болон browser хоёулаа ашиглана.
// GeoJSON-д координат [уртраг (lng), өргөрөг (lat)] дарааллаар байдаг.

type Ring = [number, number][]
/** Олон өнцөгт: эхний ring нь гадна хил, бусад нь нүх */
type PolygonRings = Ring[]

export type LatLng = { lat: number; lng: number }

/** Улаанбаатар орчмын хүрээ (Багануур, Багахангай, Налайх багтана) */
export const UB_BOUNDS = { minLat: 47.2, maxLat: 48.3, minLng: 106.3, maxLng: 108.5 }
export const UB_CENTER: LatLng = { lat: 47.9186, lng: 106.9176 }

export function isInUbArea(p: LatLng): boolean {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= UB_BOUNDS.minLat &&
    p.lat <= UB_BOUNDS.maxLat &&
    p.lng >= UB_BOUNDS.minLng &&
    p.lng <= UB_BOUNDS.maxLng
  )
}

const isPosition = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])

const isRing = (v: unknown): v is Ring => Array.isArray(v) && v.length >= 4 && v.every(isPosition)

const isPolygonCoords = (v: unknown): v is PolygonRings =>
  Array.isArray(v) && v.length >= 1 && v.every(isRing)

/**
 * Polygon, MultiPolygon, Feature, FeatureCollection-ийг олон өнцөгтүүдийн жагсаалт болгоно.
 * geojson.io-оос хуулсан ямар ч хэлбэрийг хүлээж авна. Буруу бол null.
 */
export function toPolygons(input: unknown): PolygonRings[] | null {
  if (!input || typeof input !== 'object') return null
  const g = input as {
    type?: string
    coordinates?: unknown
    geometry?: unknown
    features?: unknown
  }
  switch (g.type) {
    case 'Polygon':
      return isPolygonCoords(g.coordinates) ? [g.coordinates] : null
    case 'MultiPolygon':
      return Array.isArray(g.coordinates) &&
        g.coordinates.length > 0 &&
        g.coordinates.every(isPolygonCoords)
        ? (g.coordinates as PolygonRings[])
        : null
    case 'Feature':
      return toPolygons(g.geometry)
    case 'FeatureCollection': {
      if (!Array.isArray(g.features) || g.features.length === 0) return null
      const all: PolygonRings[] = []
      for (const f of g.features) {
        const p = toPolygons(f)
        if (!p) return null
        all.push(...p)
      }
      return all
    }
    default:
      return null
  }
}

/** Ray casting: цэг ring дотор байгаа эсэх */
function inRing(p: LatLng, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export function containsPoint(polygons: PolygonRings[], p: LatLng): boolean {
  return polygons.some(([outer, ...holes]) => inRing(p, outer) && !holes.some((h) => inRing(p, h)))
}

export type ZoneLike = { id?: string | null; name: string; feeMnt: number; area?: unknown }

/**
 * Цэг аль бүсэд хамаарахыг олно: хил нь цэгийг агуулсан эхний бүс,
 * олдохгүй бол хилгүй (бусад бүх газар) бүс. Аль нь ч биш бол null.
 */
export function zoneForPoint<Z extends ZoneLike>(zones: Z[], p: LatLng): Z | null {
  for (const z of zones) {
    const polys = z.area ? toPolygons(z.area) : null
    if (polys && containsPoint(polys, p)) return z
  }
  return zones.find((z) => !z.area) ?? null
}

/** Аль нэг бүс хилтэй бол газрын зургаар сонгоно */
export const usesMap = (zones: ZoneLike[]) => zones.some((z) => !!z.area)

export const osmLink = (p: LatLng) =>
  `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(6)}&mlon=${p.lng.toFixed(6)}#map=17/${p.lat.toFixed(6)}/${p.lng.toFixed(6)}`
