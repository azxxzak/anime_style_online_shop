'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState, useTransition } from 'react'

import { LocationPicker } from '@/components/LocationPicker'
import { useCart } from '@/lib/cart'
import { formatMnt } from '@/lib/format'
import { type LatLng, usesMap, zoneForPoint } from '@/lib/geo'
import { khorooCount, UB_DISTRICTS } from '@/lib/mongolia'
import { orderHref, saveRecentOrder } from '@/lib/recentOrders'
import { useCartLines } from '@/lib/useCartLines'

import { type CheckoutInput, placeOrder } from './actions'
import { suggestAddress } from './geocode'

type AutoKey = 'district' | 'khoroo' | 'address'
type GeoStatus = 'idle' | 'loading' | 'filled' | 'none'

type Zone = { id: string; name: string; description: string | null; feeMnt: number; area: unknown }
type FieldErrors = Partial<Record<keyof CheckoutInput, string>>

/** Нэвтэрсэн хэрэглэгчийн өмнөх мэдээлэл */
export type CheckoutDefaults = {
  name: string
  phone: string
  district: string
  khoroo: string
  address: string
  location: LatLng | null
}

export function CheckoutForm({ zones, defaults }: { zones: Zone[]; defaults?: CheckoutDefaults }) {
  const router = useRouter()
  const { items, clear } = useCart()
  const { lines, subtotal, maxLead, loading, error, hasInvalid } = useCartLines()
  const mapMode = usesMap(zones)
  const [zoneId, setZoneId] = useState<string>(zones.length === 1 ? zones[0].id : '')
  // Өмнөх захиалгын цэг. Үүнийг дахин хаяг болгон хөрвүүлэхгүй (хаяг нь аль хэдийн бөглөгдсөн)
  const initialLocation = useRef(defaults?.location ?? null)
  const [location, setLocation] = useState<LatLng | null>(initialLocation.current)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, startTransition] = useTransition()

  // Байршил сонгоход дүүрэг, хороо, хаягийг автоматаар бөглөнө (хоосон эсвэл өмнө нь бид бөглөсөн талбарыг л)
  const formRef = useRef<HTMLFormElement>(null)
  const autoFilled = useRef<Partial<Record<AutoKey, string>>>({})
  const geoRequest = useRef(0)
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle')
  // Хорооны жагсаалт дүүргээс хамаардаг тул хоёуланг нь state-ээр удирдана
  const [district, setDistrict] = useState(defaults?.district ?? '')
  const [khoroo, setKhoroo] = useState(defaults?.khoroo ?? '')
  const current = useRef({ district, khoroo })
  current.current = { district, khoroo }
  const chooseDistrict = (d: string) => {
    setDistrict(d)
    // Шинэ дүүрэгт байхгүй хорооны дугаар үлдэхгүй
    setKhoroo((k) => (k && Number(k) > khorooCount(d) ? '' : k))
  }

  useEffect(() => {
    if (!location || location === initialLocation.current) return
    const id = ++geoRequest.current
    // Marker чирэх үед олон удаа дуудахгүйн тулд түр хүлээнэ
    const timer = window.setTimeout(async () => {
      setGeoStatus('loading')
      const guess = await suggestAddress(location.lat, location.lng).catch(() => null)
      if (id !== geoRequest.current) return // энэ хооронд өөр цэг сонгосон
      const form = formRef.current
      if (!guess || !form) return setGeoStatus('none')
      let filled = false
      // Хоосон эсвэл өмнө нь бид бөглөсөн бол л солино (хэрэглэгчийн сонгосон/бичсэнийг хөндөхгүй)
      const mayFill = (key: AutoKey, now: string) => now.trim() === '' || now === autoFilled.current[key]
      let nextDistrict = current.current.district
      if (guess.district && mayFill('district', nextDistrict)) {
        nextDistrict = guess.district
        autoFilled.current.district = guess.district
        chooseDistrict(guess.district)
        filled = true
      }
      if (guess.khoroo && Number(guess.khoroo) <= khorooCount(nextDistrict) && mayFill('khoroo', current.current.khoroo)) {
        autoFilled.current.khoroo = guess.khoroo
        setKhoroo(guess.khoroo)
        filled = true
      }
      const address = form.querySelector<HTMLTextAreaElement>('textarea[name="address"]')
      if (address && guess.address && mayFill('address', address.value)) {
        address.value = guess.address
        autoFilled.current.address = guess.address
        filled = true
      }
      setGeoStatus(filled ? 'filled' : 'none')
    }, 600)
    return () => window.clearTimeout(timer)
  }, [location])

  if (loading) return <p>Ачаалж байна…</p>
  if (error) return <p>Сагсыг ачаалж чадсангүй. Хуудсаа дахин ачаална уу.</p>
  if (items.length === 0) {
    return (
      <div className="empty">
        <p>Сагс хоосон байна.</p>
        <Link href="/">Бараа үзэх</Link>
      </div>
    )
  }
  if (hasInvalid) {
    return (
      <p className="form-error">
        Сагсанд худалдаанд байхгүй бараа байна. <Link href="/cart">Сагс руу буцаж</Link> хасна уу.
      </p>
    )
  }

  // Газрын зургийн горимд бүс нь цэгээс тодорхойлогдоно (сервер мөн дахин шалгана)
  const zone = mapMode
    ? location
      ? zoneForPoint(zones, location)
      : null
    : zones.find((z) => z.id === zoneId)
  const total = subtotal + (zone?.feeMnt ?? 0)

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const input: CheckoutInput = {
      items: items.map((i) => ({ productId: i.productId, options: i.options, qty: i.qty })),
      name: String(f.get('name') ?? ''),
      phone: String(f.get('phone') ?? ''),
      zoneId,
      location: mapMode ? location : null,
      district: String(f.get('district') ?? ''),
      khoroo: String(f.get('khoroo') ?? ''),
      address: String(f.get('address') ?? ''),
      note: String(f.get('note') ?? ''),
      website: String(f.get('website') ?? ''),
    }
    setFormError(null)
    setFieldErrors({})
    startTransition(async () => {
      try {
        const res = await placeOrder(input)
        if (!res.ok) {
          setFormError(res.error)
          setFieldErrors(res.fieldErrors ?? {})
          return
        }
        saveRecentOrder({ code: res.code, token: res.token, createdAt: new Date().toISOString() })
        clear()
        router.push(orderHref(res))
      } catch {
        setFormError('Сүлжээний алдаа гарлаа. Дахин оролдоно уу.')
      }
    })
  }

  const err = (k: keyof CheckoutInput) =>
    fieldErrors[k] ? (
      <span className="field-error" id={`${k}-error`}>
        {fieldErrors[k]}
      </span>
    ) : null
  const describedBy = (k: keyof CheckoutInput) => (fieldErrors[k] ? `${k}-error` : undefined)

  return (
    <form ref={formRef} className="checkout" onSubmit={onSubmit} noValidate>
      <div className="checkout-fields">
        <fieldset className="form-section">
          <legend>Холбоо барих</legend>
          <label className="field">
            <span>Нэр</span>
            <sakuga-input
              name="name"
              label="Нэр"
              value={defaults?.name}
              autocomplete="name"
              aria-invalid={fieldErrors.name ? 'true' : undefined}
            />
            {err('name')}
          </label>
          {/* Тусламжийн товч label дотор байвал дарахад талбар руу шилждэг тул label-ийг тусад нь */}
          <div className="field">
            <span className="label-with-tip">
              <label htmlFor="checkout-phone">Утасны дугаар</label>
              <sakuga-tooltip
                label="Утасны дугаар юунд хэрэгтэй вэ"
                text="Хүргэлтийн үеэр энэ дугаар руу залгана. Захиалгын талаар асуух зүйл гарвал мөн холбогдоно."
              />
            </span>
            <sakuga-input
              id="checkout-phone"
              name="phone"
              type="tel"
              label="Утас"
              autocomplete="tel-national"
              placeholder="99112233"
              value={defaults?.phone}
              aria-invalid={fieldErrors.phone ? 'true' : undefined}
            />
            {err('phone')}
          </div>
        </fieldset>

        {mapMode ? (
          <fieldset className="form-section">
            <legend>Хүргэлтийн байршил</legend>
            <p className="muted form-help">
              Газрын зураг дээр дарж хүргүүлэх газраа тэмдэглэнэ үү. Тасархай зураас бүхий хил нь
              бүсүүдийг харуулна.
            </p>
            <LocationPicker
              zones={zones}
              value={location}
              onChange={setLocation}
              invalid={!!fieldErrors.location}
              describedBy={describedBy('location')}
            />
            {err('location')}
            <p className="zone-result" aria-live="polite">
              {!location
                ? 'Байршил сонгоогүй байна'
                : zone
                  ? `${zone.name}: хүргэлт ${formatMnt(zone.feeMnt)}`
                  : 'Энэ байршилд одоогоор хүргэлт хийхгүй'}
            </p>
          </fieldset>
        ) : (
          <fieldset className="form-section">
            <legend>Хүргэлтийн бүс</legend>
            <div className="zone-list" role="radiogroup" aria-describedby={describedBy('zoneId')}>
              {zones.map((z) => (
                <label key={z.id} className="zone">
                  <input
                    type="radio"
                    name="zone"
                    value={z.id}
                    checked={zoneId === z.id}
                    onChange={() => setZoneId(z.id)}
                  />
                  <span className="zone-body">
                    <strong>{z.name}</strong>
                    {z.description && <span className="muted">{z.description}</span>}
                  </span>
                  <span className="zone-fee">{formatMnt(z.feeMnt)}</span>
                </label>
              ))}
            </div>
            {err('zoneId')}
          </fieldset>
        )}

        <fieldset className="form-section">
          <legend>Хаяг</legend>
          {mapMode && geoStatus !== 'idle' && (
            <p className={`geo-hint ${geoStatus}`} aria-live="polite">
              {geoStatus === 'loading'
                ? 'Байршлаас хаягийг хайж байна…'
                : geoStatus === 'filled'
                  ? 'Газрын зургаас бөглөлөө. Шалгаад орц, давхар, тоотоо нэмж бичээрэй.'
                  : 'Байршлаас хаяг олдсонгүй. Гараар бичнэ үү.'}
            </p>
          )}
          <div className="field-row">
            <label className="field">
              <span>Дүүрэг</span>
              <select
                name="district"
                required
                value={district}
                onChange={(e) => chooseDistrict(e.target.value)}
                aria-invalid={!!fieldErrors.district}
                aria-describedby={describedBy('district')}
              >
                <option value="" disabled>
                  Сонгох
                </option>
                {UB_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {err('district')}
            </label>
            <label className="field">
              <span>Хороо</span>
              <select
                name="khoroo"
                value={khoroo}
                onChange={(e) => setKhoroo(e.target.value)}
                disabled={!district}
                aria-invalid={!!fieldErrors.khoroo}
                aria-describedby={describedBy('khoroo')}
              >
                <option value="">{district ? 'Сонгох' : 'Эхлээд дүүрэг'}</option>
                {Array.from({ length: khorooCount(district) }, (_, i) => String(i + 1)).map((n) => (
                  <option key={n} value={n}>
                    {n}-р хороо
                  </option>
                ))}
              </select>
              {err('khoroo')}
            </label>
          </div>
          <label className="field">
            <span>Дэлгэрэнгүй хаяг</span>
            <textarea
              name="address"
              rows={3}
              defaultValue={defaults?.address}
              required
              maxLength={500}
              placeholder="Байр, орц, давхар, тоот. Ойролцоох тэмдэгт газар"
              aria-invalid={!!fieldErrors.address}
              aria-describedby={describedBy('address')}
            />
            {err('address')}
          </label>
          <label className="field">
            <span>Тэмдэглэл (заавал биш)</span>
            <textarea name="note" rows={2} maxLength={500} />
          </label>
        </fieldset>

        {/* Bot-д зориулсан талбар: хүнд харагдахгүй */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          className="hp"
          aria-hidden="true"
        />
      </div>

      <aside className="cart-summary checkout-summary">
        <h2>Таны захиалга</h2>
        <ul className="summary-lines">
          {lines.map(({ item, product, unit, label }) => (
            <li key={`${item.productId}-${label}`}>
              <span>
                {product!.title}
                {label && <span className="muted"> ({label})</span>} × {item.qty}
              </span>
              <span>{formatMnt(unit! * item.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="row">
          <span>Барааны дүн</span>
          <span>{formatMnt(subtotal)}</span>
        </div>
        <div className="row">
          <span>Хүргэлт</span>
          <span>
            {zone ? formatMnt(zone.feeMnt) : mapMode ? 'Байршлаа сонгоно уу' : 'Бүсээ сонгоно уу'}
          </span>
        </div>
        <div className="row total">
          <span>Нийт</span>
          <strong>{formatMnt(total)}</strong>
        </div>
        <p className="muted">
          Дараагийн алхамд дансны мэдээлэл гарна. Төлбөр баталгаажсаны дараа захиалга хийгдэж,
          ойролцоогоор {maxLead} хоногт хүргэгдэнэ.
        </p>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="cta-link" disabled={pending}>
          {pending ? 'Захиалга үүсгэж байна…' : 'Захиалга үүсгэх'}
        </button>
      </aside>
    </form>
  )
}
