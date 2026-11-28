'use client'

import React, { useState } from 'react'

import { suggestPriceMnt, type PricingSettings } from '../../lib/pricing'
import {
  isLikelyProductImage,
  MAX_DETAIL_IMAGES,
  normalizeImageUrl,
  normalizeOptions,
  normalizeSizeTable,
  parseSizeTableText,
  sizeTableToText,
  type ImportOption,
} from '../../lib/taobao'
import { hasChinese, zhToMn } from '../../lib/zhToMn'

type Category = { id: number | string; label: string }
type OkResult = {
  kind: 'ok'
  id: number | string
  priceMnt: number
  images: number
  detailImages: number
  sizeGuide: boolean
  failed: string[]
}
type Existing = {
  id: number | string
  title: string
  status: string
  priceMnt: number
  costCny: number | null
  images: number
  detailImages: number
  options: number
  hasSizeGuide: boolean
}
type Result =
  | OkResult
  | { kind: 'updated'; id: number | string; updated: string[]; skipped: string[]; failed: string[] }
  | { kind: 'error'; message: string; existingId?: number | string; existing?: Existing; failed?: string[] }

type Part = 'sizeTable' | 'detailImages' | 'cost' | 'images' | 'price' | 'options'
const PARTS: { key: Part; label: string; warn?: string }[] = [
  { key: 'sizeTable', label: 'Хэмжээний хүснэгт' },
  { key: 'detailImages', label: 'Дэлгэрэнгүй зураг' },
  { key: 'cost', label: 'Өртөг (¥)' },
  { key: 'images', label: 'Барааны зураг', warn: 'хуучин зургийг солино' },
  { key: 'price', label: 'Зарах үнэ', warn: 'таны тавьсан үнийг шинэ тооцоогоор солино' },
  {
    key: 'options',
    label: 'Сонголтууд',
    warn: 'бараан дээр гараар засварласан утгуудыг энд байгаагаар солино, SKU тэмдэглэл шинэчлэгдэнэ',
  },
]

const fmt = (n: number) => `${Math.round(n).toLocaleString('en-US')}₮`

/**
 * Хятад утгыг толиор монгол болгож, эхийг original-д хадгална.
 * Хоёр өөр хятад утга ижил монгол болбол (SKU алдагдахгүйн тулд) эхийг хаалтанд нэмнэ.
 */
const translateOptions = (opts: ImportOption[]): ImportOption[] =>
  opts.map((o) => {
    const used = new Set<string>()
    return {
      name: o.name,
      values: o.values.map((v) => {
        const original = v.original ?? v.value
        let value = zhToMn(original)
        if (used.has(value)) value = `${value} (${original})`
        used.add(value)
        return { ...v, value, ...(value !== original ? { original } : {}) }
      }),
    }
  })

type Opts = ImportOption[]

/** Сонголт бүрийн утгыг засах: монгол утга (input) + хятад эх (саарал), орчуулагдаагүйг тодруулна */
function OptionsEditor({ options, onChange }: { options: Opts; onChange: (o: Opts) => void }) {
  const setGroup = (gi: number, g: Opts[number]) => onChange(options.map((x, i) => (i === gi ? g : x)))
  return (
    <div className="tb-field tb-wide">
      <span>Сонголтууд (хамгийн ихдээ 3)</span>
      <small>
        Хятад утгуудыг толиор автоматаар монгол болгосон. Шараар тодорсон утгад орчуулагдаагүй үг
        үлдсэн тул засаарай. Хятад эх нь SKU тэмдэглэлд хадгалагдана.
      </small>
      {options.map((g, gi) => (
        <div key={gi} className="tb-opt-group">
          <div className="tb-opt-head">
            <input
              aria-label="Сонголтын нэр"
              value={g.name}
              onChange={(e) => setGroup(gi, { ...g, name: e.target.value })}
            />
            <button type="button" onClick={() => onChange(options.filter((_, i) => i !== gi))} aria-label={`${g.name} сонголтыг хасах`}>
              ×
            </button>
          </div>
          <div className="tb-opt-values">
            {g.values.map((v, vi) => (
              <div
                key={vi}
                className={[
                  'tb-opt-value',
                  hasChinese(v.value) && 'untranslated',
                  !v.original && !v.image && v.value.length <= 6 && 'short',
                  v.image && 'with-image',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {v.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="tb-opt-img"
                    src={v.image.replace(/(\.(?:jpe?g|png|webp|gif))$/i, '$1_80x80.jpg')}
                    alt=""
                    title="Энэ сонголтын зураг. Сонгоход барааны зураг үүн рүү шилжинэ."
                    referrerPolicy="no-referrer"
                  />
                )}
                <input
                  aria-label={`${g.name} утга ${vi + 1}`}
                  value={v.value}
                  onChange={(e) =>
                    setGroup(gi, { ...g, values: g.values.map((x, i) => (i === vi ? { ...x, value: e.target.value } : x)) })
                  }
                />
                {v.original && <small title="Taobao-гийн эх утга">{v.original}</small>}
                <button
                  type="button"
                  aria-label={`${v.value} утгыг хасах`}
                  onClick={() => setGroup(gi, { ...g, values: g.values.filter((_, i) => i !== vi) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button type="button" className="tb-add" onClick={() => setGroup(gi, { ...g, values: [...g.values, { value: '' }] })}>
              + утга
            </button>
          </div>
        </div>
      ))}
      {options.length < 3 && (
        <button type="button" className="tb-add" onClick={() => onChange([...options, { name: '', values: [{ value: '' }] }])}>
          + сонголт нэмэх
        </button>
      )}
    </div>
  )
}

const urlsFromText = (text: string) =>
  [...new Set(text.split(/\s+/).map((s) => normalizeImageUrl(s)).filter((s): s is string => !!s))]

const productUrls = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && isLikelyProductImage(x)) : []

/** Зургийн холбоосын textarea + × товчтой жижиг зургууд */
function ImageListField(props: {
  label: string
  hint?: string
  text: string
  onChange: (text: string) => void
  required?: boolean
}) {
  const urls = urlsFromText(props.text)
  const remove = (src: string) =>
    props.onChange(
      props.text
        .split(/\s+/)
        .filter((s) => s && normalizeImageUrl(s) !== src)
        .join('\n'),
    )
  return (
    <div className="tb-field tb-wide">
      <label>
        <span>
          {props.label} ({urls.length})
        </span>
        <textarea rows={3} value={props.text} onChange={(e) => props.onChange(e.target.value)} required={props.required} />
      </label>
      {props.hint && <small>{props.hint}</small>}
      {urls.length > 0 && (
        <div className="tb-thumbs">
          {urls.map((src, i) => (
            <div key={src} className="tb-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`${props.label} ${i + 1}`} referrerPolicy="no-referrer" loading="lazy" />
              <button type="button" aria-label={`${props.label} ${i + 1}-ийг хасах`} onClick={() => remove(src)}>
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function TaobaoImportForm({ categories, pricing }: { categories: Category[]; pricing: PricingSettings }) {
  const [pasted, setPasted] = useState('')
  const [pasteError, setPasteError] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [titleMn, setTitleMn] = useState('')
  const [priceCny, setPriceCny] = useState('')
  const [imagesText, setImagesText] = useState('')
  const [detailText, setDetailText] = useState('')
  const [options, setOptions] = useState<Opts>([])
  const [sizeText, setSizeText] = useState('')
  const [seller, setSeller] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [cargo, setCargo] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  // Хэрэглэгчийн засварыг хадгалахын тулд аюултай хэсгүүд анхдагчаар сонгогдоогүй
  const [parts, setParts] = useState<Set<Part>>(new Set(['sizeTable', 'detailImages', 'cost']))

  const images = urlsFromText(imagesText)
  const detailImages = urlsFromText(detailText).filter((u) => !images.includes(u))
  const sizeTable = parseSizeTableText(sizeText)
  const cargoMnt = cargo === '' ? null : Number(cargo)
  const suggested = suggestPriceMnt(Number(priceCny), pricing, cargoMnt)

  const applyPaste = (value: string) => {
    setPasted(value)
    setPasteError(null)
    if (!value.trim()) return
    try {
      const d = JSON.parse(value) as Record<string, unknown>
      if (typeof d.url === 'string') setUrl(d.url)
      if (typeof d.title === 'string') setTitle(d.title)
      if (typeof d.priceCny === 'number') setPriceCny(String(d.priceCny))
      // Icon, сэтгэгдлийн зургийг хасна. Дутуу бол admin гараар нэмнэ
      if (Array.isArray(d.images)) setImagesText(productUrls(d.images).join('\n'))
      if (Array.isArray(d.detailImages)) setDetailText(productUrls(d.detailImages).join('\n'))
      // Bookmarklet утгыг текстээр өгдөг: normalizeOptions нь текст болон {value}-г хоёуланг нь хүлээж авна
      if (Array.isArray(d.options)) setOptions(translateOptions(normalizeOptions(d.options)))
      setSizeText(sizeTableToText(normalizeSizeTable(d.sizeTable)))
      // Дэлгүүрийн нэрний доор үнэлгээ зэрэг мөрүүд хуулагддаг тул эхний мөрийг авна
      if (typeof d.seller === 'string') setSeller(d.seller.split('\n')[0].trim())
    } catch {
      setPasteError('JSON уншиж чадсангүй. Bookmark-аар дахин хуулна уу.')
    }
  }

  const payloadBody = () => ({
    url,
    title,
    titleMn,
    priceCny: Number(priceCny),
    images,
    detailImages,
    options: normalizeOptions(options),
    sizeTable,
    seller,
    categoryId: categoryId ? (Number.isNaN(Number(categoryId)) ? categoryId : Number(categoryId)) : null,
    cargoMnt,
  })

  const post = (extra: Record<string, unknown> = {}) =>
    fetch('/api/products/import', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...payloadBody(), ...extra }),
    })

  const runUpdate = async () => {
    setBusy(true)
    try {
      const update = Object.fromEntries([...parts].map((p) => [p, true]))
      const res = await post({ mode: 'update', update })
      const body = await res.json().catch(() => ({}))
      if (res.ok) {
        setResult({ kind: 'updated', id: body.id, updated: body.updated ?? [], skipped: body.skipped ?? [], failed: body.failed ?? [] })
      } else {
        setResult((prev) => ({
          kind: 'error',
          message: body.error ?? `Алдаа (${res.status})`,
          existingId: prev?.kind === 'error' ? prev.existingId : undefined,
          existing: prev?.kind === 'error' ? prev.existing : undefined,
          failed: body.failed,
        }))
      }
    } catch {
      setResult({ kind: 'error', message: 'Сүлжээний алдаа. Дахин оролдоно уу.' })
    } finally {
      setBusy(false)
    }
  }

  const togglePart = (p: Part) =>
    setParts((prev) => {
      const next = new Set(prev)
      if (next.has(p)) next.delete(p)
      else next.add(p)
      return next
    })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      const res = await post()
      const body = await res.json().catch(() => ({}))
      if (res.ok) {
        setResult({
          kind: 'ok',
          id: body.id,
          priceMnt: body.priceMnt,
          images: body.images,
          detailImages: body.detailImages ?? 0,
          sizeGuide: !!body.sizeGuide,
          failed: body.failed ?? [],
        })
      } else {
        setResult({
          kind: 'error',
          message: body.error ?? `Алдаа (${res.status})`,
          existingId: body.existingId,
          existing: body.existing,
          failed: body.failed,
        })
      }
    } catch {
      setResult({ kind: 'error', message: 'Сүлжээний алдаа. Дахин оролдоно уу.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="tb-form" onSubmit={submit}>
      <label className="tb-field">
        <span>Taobao-оос хуулсан JSON</span>
        <textarea
          rows={3}
          value={pasted}
          onChange={(e) => applyPaste(e.target.value)}
          placeholder='{"url": "https://item.taobao.com/item.htm?id=...", ...}'
        />
        {pasteError && <em className="tb-error">{pasteError}</em>}
      </label>

      <div className="tb-grid">
        <label className="tb-field tb-wide">
          <span>Барааны холбоос *</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://item.taobao.com/item.htm?id=..." required />
        </label>
        <label className="tb-field">
          <span>Эх нэр (хятадаар) *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="tb-field">
          <span>Монгол нэр</span>
          <input value={titleMn} onChange={(e) => setTitleMn(e.target.value)} placeholder="Хоосон бол эх нэрийг ашиглана" />
        </label>
        <label className="tb-field">
          <span>Үнэ (¥) *</span>
          <input type="number" min="0" step="0.01" value={priceCny} onChange={(e) => setPriceCny(e.target.value)} required />
        </label>
        <label className="tb-field">
          <span>Карго (₮)</span>
          <input
            type="number"
            min="0"
            value={cargo}
            onChange={(e) => setCargo(e.target.value)}
            placeholder={`Тохиргооноос: ${pricing.cargoPerItemMnt ?? 0}`}
          />
        </label>
        <label className="tb-field">
          <span>Ангилал</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Дараа сонгоно</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="tb-field">
          <span>Худалдагч</span>
          <input value={seller} onChange={(e) => setSeller(e.target.value)} />
        </label>
        <OptionsEditor options={options} onChange={setOptions} />

        <div className="tb-field tb-wide">
          <label>
            <span>Хэмжээний хүснэгт (эхний мөр нь баганын нэр, "|"-ээр тусгаарлана)</span>
            <textarea
              rows={4}
              value={sizeText}
              onChange={(e) => setSizeText(e.target.value)}
              placeholder={'Хэмжээ | Бүсэлхий (см) | Ташаа (см) | Өмдний урт (см)\n28 | 71.5 | 102.5 | 101'}
            />
          </label>
          <small>
            Taobao дээр &quot;查看完整尺码&quot; дарж бүтэн хүснэгтийг нээгээд bookmark дарвал бүх мөр
            хуулагдана. Хоосон бол хүснэгт үүсгэхгүй.
          </small>
          {sizeTable && (
            <div className="tb-size-preview">
              <table>
                <thead>
                  <tr>
                    {sizeTable.columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizeTable.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <ImageListField label="Барааны зураг" text={imagesText} onChange={setImagesText} required />
        <ImageListField
          label="Дэлгэрэнгүй зураг"
          hint={`"图文详情" хэсгийн материал, хэмжилтийн зургууд. Хамгийн ихдээ ${MAX_DETAIL_IMAGES}. Цөөн хуулагдсан бол Taobao хуудсыг доош нь хүртэл гүйлгээд bookmark-аа дахин дарна уу.`}
          text={detailText}
          onChange={setDetailText}
        />
      </div>

      <div className="tb-price">
        {pricing.cnyToMnt ? (
          suggested !== null ? (
            <>
              Санал болгох зарах үнэ: <strong>{fmt(suggested)}</strong>
              <small>
                (¥{priceCny} × {pricing.cnyToMnt}₮ + карго {cargoMnt ?? pricing.cargoPerItemMnt ?? 0}₮) × {100 + (pricing.marginPercent ?? 0)}%
              </small>
            </>
          ) : (
            'Үнээ юаниар оруулна уу'
          )
        ) : (
          <span className="tb-error">Дэлгүүрийн тохиргоо &gt; Үнэ тооцоо хэсэгт юанийн ханшаа оруулна уу.</span>
        )}
      </div>

      <button type="submit" className="tb-submit" disabled={busy || !pricing.cnyToMnt}>
        {busy
          ? `${images.length + detailImages.length} зураг татаж, импортолж байна…`
          : 'Ноорог бараа үүсгэх'}
      </button>

      {result?.kind === 'ok' && (
        <p className="tb-ok" role="status">
          Ноорог бараа үүслээ: {result.images} зураг, {result.detailImages} дэлгэрэнгүй зураг
          {result.sizeGuide ? ', хэмжээний хүснэгт' : ''}, {fmt(result.priceMnt)}.{' '}
          <a href={`/admin/collections/products/${result.id}`}>Засаж, нийтлэх</a>
          {result.failed.length > 0 && <span> {result.failed.length} зураг татагдсангүй.</span>}
        </p>
      )}
      {result?.kind === 'updated' && (
        <p className="tb-ok" role="status">
          Шинэчиллээ: {result.updated.join(', ')}.{' '}
          <a href={`/admin/collections/products/${result.id}`}>Барааг нээх</a>
          {result.skipped.length > 0 && <span> Алгассан: {result.skipped.join('; ')}.</span>}
          {result.failed.length > 0 && <span> {result.failed.length} зураг татагдсангүй.</span>}
        </p>
      )}
      {result?.kind === 'error' && (
        <p className="tb-error" role="alert">
          {result.message}
          {result.existingId != null && (
            <>
              {' '}
              <a href={`/admin/collections/products/${result.existingId}`}>Өмнөх барааг нээх</a>
            </>
          )}
        </p>
      )}
      {result?.kind === 'error' && result.existing && (
        <fieldset className="tb-update">
          <legend>Өмнө импортолсон барааг шинэчлэх</legend>
          <p className="tb-existing">
            <strong>{result.existing.title}</strong> ({result.existing.status === 'published' ? 'нийтлэгдсэн' : 'ноорог'}
            ): {fmt(result.existing.priceMnt)}
            {result.existing.costCny != null && <>, өртөг ¥{result.existing.costCny}</>}, {result.existing.images} зураг,{' '}
            {result.existing.detailImages} дэлгэрэнгүй зураг, {result.existing.options} сонголт,{' '}
            {result.existing.hasSizeGuide ? 'хэмжээний хүснэгттэй' : 'хэмжээний хүснэгтгүй'}.
          </p>
          <p className="tb-note">
            Зөвхөн сонгосон хэсэг шинэчлэгдэнэ. Нэр, ангилал, төлөв өөрчлөгдөхгүй.
          </p>
          <div className="tb-parts">
            {PARTS.map((p) => (
              <label key={p.key} className="tb-part">
                <input type="checkbox" checked={parts.has(p.key)} onChange={() => togglePart(p.key)} />
                <span>
                  {p.label}
                  {p.warn && <small> ({p.warn})</small>}
                </span>
              </label>
            ))}
          </div>
          <button type="button" className="tb-submit" onClick={runUpdate} disabled={busy || parts.size === 0}>
            {busy ? 'Шинэчилж байна…' : 'Сонгосон хэсгийг шинэчлэх'}
          </button>
        </fieldset>
      )}
    </form>
  )
}
