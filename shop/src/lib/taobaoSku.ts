// Захиалгын монгол сонголтыг Taobao-гийн хятад SKU нэртэй тааруулна (admin-д л хэрэглэнэ).
// skuNotes-ийн мөр бүр дараах хоёр хэлбэрийн аль нэг байна:
//   "Өнгө: Хар (намар-өвөл) = 黑色（秋冬款）"   (импортоор автоматаар бичигдсэн)
//   "Хар (намар-өвөл) = 黑色（秋冬款）"         (гараар бичсэн)

export type SkuPart = { name: string; value: string; original?: string }

type SkuMap = { byName: Map<string, string>; byValue: Map<string, string> }

const norm = (s: string) => s.trim().toLowerCase()

export function parseSkuNotes(notes: string | null | undefined): SkuMap {
  const byName = new Map<string, string>()
  const byValue = new Map<string, string>()
  for (const raw of (notes ?? '').split('\n')) {
    const eq = raw.lastIndexOf(' = ')
    if (eq < 0) continue
    const left = raw.slice(0, eq).trim()
    const original = raw.slice(eq + 3).trim()
    if (!left || !original) continue
    const colon = left.indexOf(': ')
    if (colon > 0) {
      const name = left.slice(0, colon)
      const value = left.slice(colon + 2)
      byName.set(`${norm(name)}\u0000${norm(value)}`, original)
      if (!byValue.has(norm(value))) byValue.set(norm(value), original)
    } else if (!byValue.has(norm(left))) {
      byValue.set(norm(left), original)
    }
  }
  return { byName, byValue }
}

/** Сонголт бүрийн Taobao дээрх хятад нэрийг олно. Олдохгүй бол original хоосон (утга нь Taobao-тэй ижил гэсэн үг) */
export function skuParts(selection: unknown, notes: string | null | undefined): SkuPart[] {
  if (!selection || typeof selection !== 'object' || Array.isArray(selection)) return []
  const map = parseSkuNotes(notes)
  return Object.entries(selection as Record<string, unknown>)
    .filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '')
    .map(([name, value]) => {
      const original =
        map.byName.get(`${norm(name)}\u0000${norm(value)}`) ?? map.byValue.get(norm(value))
      return { name, value, ...(original ? { original } : {}) }
    })
}

/** Зөвхөн http(s) холбоосыг зөвшөөрнө (javascript: гэх мэтээс сэргийлнэ) */
export function safeExternalUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}
