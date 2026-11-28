'use client'

// sakuga-vfx-ийн эффект хөдөлгүүр (button.js / toast.js ачаалагдахад window.SakugaFX болно).
// Энгийн товчнуудад (картын "+", тоо, өнгө/хэмжээ) ижил анимэ "цохилт"-ын эффект өгнө.
// Скрипт ачаалагдаагүй эсвэл "хөдөлгөөн багасгах" асаалттай бол юу ч хийхгүй.

type Pt = { x: number; y: number; w: number; h: number }
type SakugaFX = {
  at: (el: Element, fx?: number, fy?: number) => Pt
  burst: (x: number, y: number, o?: { r?: number; spikes?: number; life?: number }) => void
  shards: (x: number, y: number, o?: { n?: number; speed?: number; size?: number; life?: number }) => void
  ticks: (x: number, y: number, o?: { n?: number; r?: number; len?: number; dir?: number; life?: number }) => void
  kira: (x: number, y: number, o?: { r?: number; life?: number }) => void
  puff: (x: number, y: number, o?: { n?: number; size?: number; life?: number }) => void
  sfx: (name: 'pon' | 'kachi' | 'don', x: number, y: number, o?: { size?: number; rot?: number; life?: number }) => void
}

const get = (): SakugaFX | null => {
  if (typeof window === 'undefined') return null
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return ((window as unknown as { SakugaFX?: SakugaFX }).SakugaFX ?? null)
}

/** Картын "+" товч: бараа сагсанд орох үед */
export function fxAdd(el: Element | null) {
  const fx = get()
  if (!fx || !el) return
  const c = fx.at(el)
  fx.burst(c.x, c.y, { r: 34, spikes: 11, life: 0.3 })
  fx.shards(c.x, c.y - 4, { n: 6, speed: 150, size: 4, life: 0.6 })
  fx.sfx('pon', c.x - 6, c.y - c.h - 6, { size: 40, rot: -0.2, life: 0.75 })
}

/** Өнгө, хэмжээ сонгох: буланд зураас + гялбаа */
export function fxSelect(el: Element | null) {
  const fx = get()
  if (!fx || !el) return
  const c = fx.at(el, 1, 0)
  fx.ticks(c.x - 2, c.y + 2, { n: 3, r: 10, len: 8, dir: -0.8, life: 0.32 })
  fx.kira(c.x - 4, c.y + 6, { r: 7, life: 0.45 })
}

/** Тоо нэмэх/хасах: жижиг "kachi" */
export function fxTick(el: Element | null, up: boolean) {
  const fx = get()
  if (!fx || !el) return
  const c = fx.at(el)
  fx.ticks(c.x, c.y - c.h / 2, { n: 3, r: 12, len: 7, dir: -Math.PI / 2, life: 0.28 })
  if (up) fx.kira(c.x + 8, c.y - c.h / 2 - 4, { r: 6, life: 0.4 })
}
