import { RichText } from '@payloadcms/richtext-lexical/react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { AddToCartButton } from '@/components/AddToCartButton'
import { DetailImages } from '@/components/DetailImages'
import { ProductGallery } from '@/components/ProductGallery'
import { ProductImageSync } from '@/components/ProductImageSync'
import { ProductTabs } from '@/components/ProductTabs'
import { SimilarProducts } from '@/components/SimilarProducts'
import { SizeGuideTable } from '@/components/SizeGuideTable'
import { formatMnt } from '@/lib/format'
import { AUDIENCE_LABEL, categoryOf } from '@/lib/products'
import config from '@/payload.config'
import type { Media } from '@/payload-types'

export const dynamic = 'force-dynamic'

async function getProduct(slug: string) {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    depth: 2,
    limit: 1,
    // Taobao эх сурвалжийг олон нийтийн хуудсанд хэзээ ч гаргахгүй
    select: { source: false },
  })
  return docs[0] ?? null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug)
  return { title: product ? `${product.title} | Anime Shop` : 'Олдсонгүй | Anime Shop' }
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug)
  if (!product) notFound()

  const payload = await getPayload({ config: await config })
  const settings = await payload.findGlobal({ slug: 'store-settings' })

  const lead = product.leadTimeDays ?? 21
  const zones = (settings.deliveryZones ?? []).filter((z) => z.name)
  const category = categoryOf(product)
  const parent = category?.parent && typeof category.parent === 'object' ? category.parent : null
  const sizeGuide = typeof product.sizeGuide === 'object' ? product.sizeGuide : null
  // Client component руу зөвхөн хэрэгтэй талбаруудыг дамжуулна
  const toImgs = (rows: { image: number | Media }[] | null | undefined) =>
    (rows ?? [])
      .map((r) => (typeof r.image === 'object' ? r.image : null))
      .filter((m): m is Media & { url: string } => !!m?.url)
      .map((m) => ({ id: m.id, url: m.url, alt: m.alt }))
  const gallery = toImgs(product.images)
  // Өнгө, загварын зураг галерейд байхгүй бол төгсгөлд нь нэмнэ (өнгө сонгоход тэр рүү шилжинэ)
  const optionImgs = toImgs(
    (product.options ?? []).flatMap((o) =>
      (o.values ?? []).flatMap((v) => (v.image ? [{ image: v.image }] : [])),
    ),
  )
  const images = [...gallery, ...optionImgs.filter((m, i, a) => !gallery.some((g) => g.id === m.id) && a.findIndex((x) => x.id === m.id) === i)]
  const detailImages = toImgs(product.detailImages)

  return (
    <article className="product">
      <nav className="crumbs" aria-label="Байршил">
        <Link href="/">Нүүр</Link>
        {parent && (
          <>
            {' / '}
            <Link href={`/?category=${parent.slug}`}>{parent.title}</Link>
          </>
        )}
        {category && (
          <>
            {' / '}
            <Link href={`/?category=${category.slug}`}>{category.title}</Link>
          </>
        )}
      </nav>

      <ProductImageSync>
      <div className="product-layout">
        <ProductGallery images={images} />

        <div className="product-info">
          {product.franchise && (
            <Link className="tag" href={`/?franchise=${encodeURIComponent(product.franchise)}`}>
              {product.franchise}
            </Link>
          )}
          <h1>{product.title}</h1>
          <p className="price">{formatMnt(product.priceMnt)}</p>

          <ul className="badges">
            {product.licensed && <li className="licensed">Албан ёсны лицензтэй</li>}
            {product.audience && product.audience !== 'unisex' && (
              <li>{AUDIENCE_LABEL[product.audience]}</li>
            )}
            <li>Урьдчилсан захиалга</li>
            <li>{lead} хоногт ирнэ</li>
          </ul>

          <AddToCartButton
            product={{
              id: product.id,
              title: product.title,
              priceMnt: product.priceMnt,
              options: product.options,
            }}
          />

          <ProductTabs
            label="Барааны мэдээлэл"
            tabs={[
              ...(sizeGuide
                ? [
                    {
                      key: 'size',
                      label: 'Хэмжээ',
                      content: <SizeGuideTable bare guide={sizeGuide} exchangeNote={settings.sizeExchangeNote} />,
                    },
                  ]
                : []),
              ...(product.description
                ? [
                    {
                      key: 'about',
                      label: 'Тайлбар',
                      content: (
                        <div className="description">
                          <RichText data={product.description} />
                        </div>
                      ),
                    },
                  ]
                : []),
              {
                key: 'delivery',
                label: 'Хүргэлт',
                content: (
                  <dl className="delivery-facts">
                    <div>
                      <dt>Хугацаа</dt>
                      <dd>Төлбөр баталгаажсанаас хойш ойролцоогоор {lead} хоногт Улаанбаатарт хүргэнэ.</dd>
                    </div>
                    {zones.length > 0 && (
                      <div>
                        <dt>Хүргэлтийн үнэ</dt>
                        <dd>{zones.map((z) => `${z.name}: ${formatMnt(z.feeMnt)}`).join(' · ')}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Төлбөр</dt>
                      <dd>
                        Дансаар шилжүүлнэ. Захиалга өгснөөс хойш {settings.paymentWindowHours ?? 24} цагийн дотор
                        төлнө.
                      </dd>
                    </div>
                    <div>
                      <dd>
                        <Link href="/how-to-order">Дэлгэрэнгүй: Хэрхэн захиалах вэ</Link>
                      </dd>
                    </div>
                  </dl>
                ),
              },
            ]}
          />
        </div>
      </div>
      </ProductImageSync>

      <DetailImages images={detailImages} />

      <SimilarProducts product={product} />
    </article>
  )
}
