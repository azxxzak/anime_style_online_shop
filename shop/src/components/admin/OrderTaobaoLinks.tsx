import type { Payload } from 'payload'

import { safeExternalUrl, skuParts, type SkuPart } from '@/lib/taobaoSku'

type OrderItem = { product?: unknown; title?: string; options?: unknown; qty?: number }

type Line = {
  key: string
  title: string
  qty: number
  productId: number | null
  url: string | null
  parts: SkuPart[]
}

const productIdOf = (p: unknown): number | null => {
  if (typeof p === 'number') return p
  if (typeof p === 'string' && /^\d+$/.test(p)) return Number(p)
  if (p && typeof p === 'object' && 'id' in p) return productIdOf((p as { id: unknown }).id)
  return null
}

/** Захиалгын бараа бүрийн Taobao холбоос, хятад SKU-г бэлтгэнэ */
async function loadLines(payload: Payload, items: unknown): Promise<Line[]> {
  const list = (Array.isArray(items) ? items : []) as OrderItem[]
  const ids = [...new Set(list.map((i) => productIdOf(i.product)).filter((n): n is number => n !== null))]
  const products = ids.length
    ? (
        await payload.find({
          collection: 'products',
          where: { id: { in: ids } },
          select: { source: true },
          depth: 0,
          limit: ids.length,
          pagination: false,
        })
      ).docs
    : []
  const byId = new Map(products.map((p) => [p.id, p]))
  return list.map((item, i) => {
    const productId = productIdOf(item.product)
    const source = productId !== null ? byId.get(productId)?.source : undefined
    return {
      key: `${i}-${productId ?? 'x'}`,
      title: item.title ?? 'Бараа',
      qty: item.qty ?? 1,
      productId,
      url: safeExternalUrl(source?.taobaoUrl),
      parts: skuParts(item.options, source?.skuNotes),
    }
  })
}

function Sku({ parts }: { parts: SkuPart[] }) {
  if (parts.length === 0) return <span className="tb-order-sku">Сонголтгүй</span>
  return (
    <span className="tb-order-sku">
      {parts.map((p, i) => (
        <span key={p.name}>
          {i > 0 && ' / '}
          {p.name}: <b lang="zh">{p.original ?? p.value}</b>
          {p.original && <small> ({p.value})</small>}
        </span>
      ))}
    </span>
  )
}

/** Захиалгын засах хуудсанд: бараа бүрийг Taobao дээр нээх товч */
export async function OrderTaobaoLinks(props: { data?: { items?: unknown }; payload: Payload }) {
  const lines = await loadLines(props.payload, props.data?.items)
  if (lines.length === 0) return null
  return (
    <div className="tb-order field-type">
      <div className="tb-order-head">
        <strong>Taobao-оос захиалах</strong>
        <small>Хятад нэр нь Taobao дээр сонгох SKU. Хаалтанд хэрэглэгчийн сонгосон монгол утга.</small>
      </div>
      <ul>
        {lines.map((l) => (
          <li key={l.key}>
            <div className="tb-order-info">
              <span className="tb-order-title">
                {l.title} <span className="tb-order-qty">× {l.qty}</span>
              </span>
              <Sku parts={l.parts} />
            </div>
            {l.url ? (
              <a className="tb-order-open" href={l.url} target="_blank" rel="noopener noreferrer">
                Taobao-д нээх ↗
              </a>
            ) : (
              <span className="tb-order-missing">
                Taobao холбоосгүй
                {l.productId !== null && (
                  <>
                    {' · '}
                    <a href={`/admin/collections/products/${l.productId}`}>бараанд нэмэх</a>
                  </>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Захиалгын жагсаалтын багана: бараа бүрийн Taobao холбоос */
export async function OrderTaobaoCell(props: { rowData?: { items?: unknown }; payload: Payload }) {
  const lines = await loadLines(props.payload, props.rowData?.items)
  if (lines.length === 0) return null
  return (
    <span className="tb-order-cell">
      {lines.map((l) =>
        l.url ? (
          <a
            key={l.key}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${l.title} × ${l.qty}${l.parts.length ? ` — ${l.parts.map((p) => p.original ?? p.value).join(' / ')}` : ''}`}
          >
            {l.title.length > 18 ? `${l.title.slice(0, 17)}…` : l.title} ↗
          </a>
        ) : (
          <span key={l.key} className="tb-order-missing" title="Taobao холбоосгүй">
            {l.title.length > 18 ? `${l.title.slice(0, 17)}…` : l.title}
          </span>
        ),
      )}
    </span>
  )
}
