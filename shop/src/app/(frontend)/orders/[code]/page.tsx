import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ORDER_STATUSES, type OrderStatus } from '@/collections/Orders'
import { CopyButton } from '@/components/CopyButton'
import { formatMnt } from '@/lib/format'
import { getCustomer } from '@/lib/customerAuth'
import { findOrderForAccount, findOrderForCustomer, isExpired } from '@/lib/orders'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Захиалга | Anime Shop',
  // Нууц линктэй хуудсыг хайлтын системд оруулахгүй, referrer-ээр токен алдагдуулахгүй
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

const FLOW: OrderStatus[] = ['pending_payment', 'paid', 'ordered', 'shipping', 'arrived', 'delivered']
const label = (s: OrderStatus) => ORDER_STATUSES.find((x) => x.value === s)?.label ?? s

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('mn-MN', {
    timeZone: 'Asia/Ulaanbaatar',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ t?: string | string[] }>
}) {
  const [{ code }, { t }] = await Promise.all([params, searchParams])
  const payload = await getPayload({ config: await config })

  // Нууц линк (?t=) эсвэл захиалга эзэмшигчийн бүртгэлээр нээнэ
  const customer = await getCustomer()
  const order =
    (t ? await findOrderForCustomer(payload, code, t) : null) ??
    (customer ? await findOrderForAccount(payload, code, customer.id) : null)
  if (!order) notFound()

  const settings = await payload.findGlobal({ slug: 'store-settings', depth: 0 })
  const bank = settings.bank
  // Хугацаа дууссан төлөгдөөгүй захиалгыг DB-д бичилгүйгээр цуцлагдсан гэж харуулна
  const status: OrderStatus = isExpired(order) ? 'cancelled' : (order.status as OrderStatus)
  const step = FLOW.indexOf(status)

  return (
    <section className="order">
      <p className="muted">Захиалга</p>
      <h1>{order.code}</h1>

      {status === 'cancelled' ? (
        <p className="form-error">
          Энэ захиалга цуцлагдсан. Төлбөр хийсэн бол {order.code} кодоо дурдаж бидэнтэй холбогдоно уу.
        </p>
      ) : (
        <ol className="timeline" aria-label="Захиалгын явц">
          {FLOW.map((s, i) => (
            <li
              key={s}
              className={i < step ? 'done' : i === step ? 'current' : undefined}
              aria-current={i === step ? 'step' : undefined}
            >
              {label(s)}
            </li>
          ))}
        </ol>
      )}

      {status === 'pending_payment' && (
        <div className="toned">
          <div className="pay-box">
            <h2>Төлбөр шилжүүлэх</h2>
            {bank?.accountNumber ? (
              <dl className="pay-details">
                <div>
                  <dt>Банк</dt>
                  <dd>{bank.bankName}</dd>
                </div>
                <div>
                  <dt>Дансны дугаар</dt>
                  <dd>
                    <span className="mono-num">{bank.accountNumber}</span>
                    <CopyButton value={bank.accountNumber} label="Дансны дугаар" />
                  </dd>
                </div>
                <div>
                  <dt>Хүлээн авагч</dt>
                  <dd>{bank.accountHolder}</dd>
                </div>
                <div>
                  <dt>Дүн</dt>
                  <dd>
                    <strong className="pay-amount">{formatMnt(order.totalMnt)}</strong>
                    <CopyButton value={String(order.totalMnt)} label="Дүн" />
                  </dd>
                </div>
                <div className="pay-ref">
                  <dt className="label-with-tip">
                    Гүйлгээний утга
                    <sakuga-tooltip
                      label="Гүйлгээний утга яагаад чухал вэ"
                      text="Бид төлбөрийг энэ кодоор нь аль захиалгынх болохыг таньдаг. Кодыг бичээгүй бол захиалга баталгаажихгүй байж магадгүй."
                    />
                  </dt>
                  <dd>
                    <strong className="mono-num">{order.code}</strong>
                    <CopyButton value={order.code} label="Гүйлгээний утга" />
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="form-error">
                Дансны мэдээлэл тохируулаагүй байна. Admin &gt; Дэлгүүрийн тохиргоо &gt; Төлбөр хэсэгт
                нэмнэ үү.
              </p>
            )}
            <p>
              Гүйлгээний утгад заавал <strong>{order.code}</strong> гэж бичнэ үү. Бид шилжүүлгийг
              шалгаад захиалгыг баталгаажуулна.
            </p>
            {order.expiresAt && (
              <p className="muted">
                {fmtDate(order.expiresAt)}-аас өмнө төлөгдөөгүй бол захиалга цуцлагдана.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="order-grid">
        <div>
          <h2>Бараа</h2>
          <ul className="summary-lines">
            {(order.items ?? []).map((i, n) => (
              <li key={i.id ?? n}>
                <span>
                  {i.title}
                  {i.optionsLabel && <span className="muted"> ({i.optionsLabel})</span>} × {i.qty}
                </span>
                <span>{formatMnt(i.lineTotalMnt)}</span>
              </li>
            ))}
          </ul>
          <div className="row">
            <span>Барааны дүн</span>
            <span>{formatMnt(order.subtotalMnt)}</span>
          </div>
          <div className="row">
            <span>Хүргэлт ({order.deliveryZone})</span>
            <span>{formatMnt(order.deliveryFeeMnt)}</span>
          </div>
          <div className="row total">
            <span>Нийт</span>
            <strong>{formatMnt(order.totalMnt)}</strong>
          </div>
        </div>
        <div>
          <h2>Хүргэлт</h2>
          <p>
            {order.customerName}, {order.customerPhone}
            <br />
            {order.district}
            {order.khoroo ? `, ${order.khoroo}-р хороо` : ''}
            <br />
            {order.address}
          </p>
        </div>
      </div>

      <p className="muted">
        {customer && order.customer === customer.id ? (
          <>
            Захиалга таны бүртгэлд хадгалагдсан. <Link href="/account">Миний захиалгууд</Link>
          </>
        ) : (
          <>
            Энэ хуудасны линкийг хадгалаарай. Захиалгынхаа явцыг эндээс харна.{' '}
            <Link href="/orders">Миний захиалгууд</Link>
          </>
        )}
      </p>
    </section>
  )
}
