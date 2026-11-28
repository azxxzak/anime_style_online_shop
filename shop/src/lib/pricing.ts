export type PricingSettings = {
  cnyToMnt?: number | null
  cargoPerItemMnt?: number | null
  marginPercent?: number | null
  roundToMnt?: number | null
}

/**
 * Taobao өртгөөс санал болгох зарах үнэ:
 * (¥ × ханш + карго) × (1 + ашиг%), roundToMnt-ээр дээш бүхэлчилнэ.
 * Ханш тохируулаагүй бол null.
 */
export function suggestPriceMnt(
  costCny: number,
  s: PricingSettings,
  cargoOverrideMnt?: number | null,
): number | null {
  if (!s.cnyToMnt || !Number.isFinite(costCny) || costCny <= 0) return null
  const cargo = cargoOverrideMnt ?? s.cargoPerItemMnt ?? 0
  const margin = s.marginPercent ?? 0
  const step = s.roundToMnt && s.roundToMnt > 0 ? s.roundToMnt : 1
  const raw = (costCny * s.cnyToMnt + cargo) * (1 + margin / 100)
  return Math.ceil(raw / step) * step
}
