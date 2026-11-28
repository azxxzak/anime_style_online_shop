export const UB_DISTRICTS = [
  'Баянгол',
  'Баянзүрх',
  'Сонгинохайрхан',
  'Сүхбаатар',
  'Хан-Уул',
  'Чингэлтэй',
  'Налайх',
  'Багануур',
  'Багахангай',
] as const

export type UbDistrict = (typeof UB_DISTRICTS)[number]

/**
 * Дүүрэг бүрийн хорооны тоо (Википедиа, 2022 оны мэдээллээр).
 * Сонгинохайрхан-ыг зарим эх сурвалж 42 гэдэг; 43-ыг үлдээв: илүү сонголт гэмгүй, дутуу бол хэрэглэгч сонгож чадахгүй.
 * Хороо шинээр нэмэгдвэл энд л засна.
 */
export const KHOROO_COUNT: Record<UbDistrict, number> = {
  Баянгол: 34,
  Баянзүрх: 43,
  Сонгинохайрхан: 43,
  Сүхбаатар: 20,
  'Хан-Уул': 25,
  Чингэлтэй: 24,
  Налайх: 8,
  Багануур: 5,
  Багахангай: 2,
}

export const khorooCount = (district: string): number =>
  (KHOROO_COUNT as Record<string, number>)[district] ?? 0

/** "+976 9911-2233" → "99112233". Монгол 8 оронтой дугаар биш бол null */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '').replace(/^\+?976/, '')
  return /^[0-9]{8}$/.test(digits) ? digits : null
}
