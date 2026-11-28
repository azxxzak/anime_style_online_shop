'use client'

// Хэрэглэгч бүртгэлгүй тул захиалгынхаа линкийг алдахгүйн тулд browser-тээ хадгална
export type RecentOrder = { code: string; token: string; createdAt: string }

const KEY = 'anime-shop-orders-v1'

export function loadRecentOrders(): RecentOrder[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed.filter(
          (o): o is RecentOrder =>
            o && typeof o.code === 'string' && typeof o.token === 'string' && typeof o.createdAt === 'string',
        )
      : []
  } catch {
    return []
  }
}

export function saveRecentOrder(order: RecentOrder): void {
  try {
    const list = [order, ...loadRecentOrders().filter((o) => o.code !== order.code)].slice(0, 20)
    window.localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // Хадгалж чадахгүй ч захиалга серверт үүссэн, линк нь хуудсанд харагдана
  }
}

export const orderHref = (o: Pick<RecentOrder, 'code' | 'token'>) =>
  `/orders/${o.code}?t=${encodeURIComponent(o.token)}`
