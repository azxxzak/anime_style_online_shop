import Link from 'next/link'
import React from 'react'

import { formatMnt } from '@/lib/format'
import { getStoreSettings, hasContact, telHref } from '@/lib/settings'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Хэрхэн захиалах вэ | Anime Shop',
  description: 'Захиалах алхмууд, төлбөр, хүргэлтийн үнэ, хугацаа.',
}

export default async function HowToOrderPage() {
  const settings = await getStoreSettings()
  const hours = settings.paymentWindowHours ?? 24
  const zones = (settings.deliveryZones ?? []).filter((z) => z.name)
  const { contact } = settings

  const steps = [
    {
      title: 'Бараагаа сонгоно',
      body: 'Өнгө, хэмжээгээ сонгоод сагсанд хийнэ. Хувцас бол хэмжээний хүснэгтийг заавал шалгаарай.',
    },
    {
      title: 'Захиалгаа баталгаажуулна',
      body: 'Нэр, утас, хаягаа бөглөж, газрын зураг дээр байршлаа тэмдэглэнэ. Танд AS-XXXXXX хэлбэрийн захиалгын код гарна.',
    },
    {
      title: 'Төлбөрөө шилжүүлнэ',
      body: `${hours} цагийн дотор манай данс руу шилжүүлж, гүйлгээний утгад захиалгын кодоо бичнэ. Бид гүйлгээг шалгаад захиалгыг баталгаажуулна.`,
    },
    {
      title: 'Хүлээж авна',
      body: 'Төлбөр баталгаажсанаас хойш 2–4 долоо хоногт хаягаар тань хүргэнэ. Явцыг захиалгын хуудаснаас харна.',
    },
  ]

  return (
    <article className="info-page">
      <h1>Хэрхэн захиалах вэ</h1>
      <p className="info-lead">
        Манай бараа урьдчилсан захиалгаар ирдэг. Та захиалж төлбөрөө хийсний дараа бид таны барааг тусгайлан
        захиалж авчирна.
      </p>

      <ol className="info-steps">
        {steps.map((s) => (
          <li key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="info-section" id="delivery" aria-labelledby="delivery-title">
        <h2 id="delivery-title">Хүргэлт</h2>
        {zones.length > 0 ? (
          <table className="info-table">
            <thead>
              <tr>
                <th scope="col">Бүс</th>
                <th scope="col">Үнэ</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id ?? z.name}>
                  <th scope="row">
                    {z.name}
                    {z.description && <small>{z.description}</small>}
                  </th>
                  <td>{formatMnt(z.feeMnt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Хүргэлтийн үнийг захиалах үед хаягаас тань хамааруулан тооцно.</p>
        )}
        <p>
          Хүргэлтийн үнийг захиалах үед таны тэмдэглэсэн байршлаас автоматаар тооцно. Хугацаа нь барааны хуудсанд
          бичигдсэн байдаг (ихэвчлэн 2–4 долоо хоног).
        </p>
      </section>

      <section className="info-section" aria-labelledby="payment-title">
        <h2 id="payment-title">Төлбөр</h2>
        <p>
          Зөвхөн дансаар шилжүүлнэ. Дансны дугаар захиалга өгсний дараа захиалгын хуудсанд гарна. Гүйлгээний утгад
          захиалгын кодоо заавал бичээрэй, эс бөгөөс төлбөрийг таньж чадахгүй.
        </p>
        <p>
          {hours} цагийн дотор төлөгдөөгүй захиалга автоматаар цуцлагдана. Дахин захиалахад асуудалгүй.
        </p>
      </section>

      {settings.sizeExchangeNote && (
        <section className="info-section" aria-labelledby="size-title">
          <h2 id="size-title">Хэмжээ</h2>
          <p className="pre-line">{settings.sizeExchangeNote}</p>
        </section>
      )}

      {settings.returnPolicy && (
        <section className="info-section" aria-labelledby="return-title">
          <h2 id="return-title">Буцаалт, солилт</h2>
          <p className="pre-line">{settings.returnPolicy}</p>
        </section>
      )}

      {hasContact(contact) && (
        <section className="info-section" id="contact" aria-labelledby="contact-title">
          <h2 id="contact-title">Асуух зүйл байвал</h2>
          <ul className="info-contact">
            {contact?.phone && (
              <li>
                Утас: <a href={telHref(contact.phone)}>{contact.phone}</a>
              </li>
            )}
            {contact?.facebookUrl && (
              <li>
                <a href={contact.facebookUrl} target="_blank" rel="noopener noreferrer">
                  Facebook хуудас
                </a>
              </li>
            )}
            {contact?.instagramUrl && (
              <li>
                <a href={contact.instagramUrl} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
              </li>
            )}
            {contact?.email && (
              <li>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </li>
            )}
            {contact?.hours && <li className="muted">{contact.hours}</li>}
          </ul>
        </section>
      )}

      <p>
        <Link href="/" className="cta-link">
          Бараа үзэх
        </Link>
      </p>
    </article>
  )
}
