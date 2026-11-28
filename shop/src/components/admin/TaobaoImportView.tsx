import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { isStaffUser } from '../../access'
import { BOOKMARKLET_CODE } from '../../lib/bookmarklet'
import { TaobaoImportForm } from './TaobaoImportForm'

export async function TaobaoImportView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  if (!isStaffUser(req.user)) redirect('/admin/login?redirect=%2Fadmin%2Ftaobao-import')

  const [settings, categories] = await Promise.all([
    req.payload.findGlobal({ slug: 'store-settings', depth: 0, req }),
    req.payload.find({ collection: 'categories', limit: 200, depth: 0, sort: 'order', req }),
  ])
  const parentTitle = new Map(categories.docs.map((c) => [c.id, c.title]))
  const categoryOptions = categories.docs
    .filter((c) => c.parent != null)
    .map((c) => ({
      id: c.id,
      label: `${parentTitle.get(typeof c.parent === 'object' ? c.parent!.id : c.parent!) ?? ''} / ${c.title}`,
    }))

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div className="tb-import">
          <h1>Taobao импорт</h1>
          <ol className="tb-steps">
            <li>
              Доорх товчийг browser-ийнхээ bookmark мөр рүү чирнэ. Чирч болохгүй бол шинэ bookmark
              үүсгээд, URL хэсэгт &quot;Код харах&quot; доторх текстийг тавина.
            </li>
            <li>Taobao-д нэвтэрч, барааны хуудсаа нээгээд bookmark-аа дарна. Өгөгдөл хуулагдана.</li>
            <li>Энд &quot;Taobao-оос хуулсан JSON&quot; талбарт тавиад, нэр, ангилал, үнийг шалгаж импортолно.</li>
          </ol>
          {/* React javascript: холбоосыг хориглодог тул энгийн HTML-ээр зурна. Код нь бидний өөрийн тогтмол текст. */}
          <p
            dangerouslySetInnerHTML={{
              __html: `<a class="tb-bookmarklet" href="${BOOKMARKLET_CODE.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" onclick="alert('Энэ товчийг bookmark мөр рүү чирнэ үү.');return false;">📌 Taobao → Anime Shop</a>`,
            }}
          />
          <details className="tb-code">
            <summary>Код харах</summary>
            <textarea readOnly rows={4} value={BOOKMARKLET_CODE} />
          </details>
          <p className="tb-note">
            Taobao хуудасны бүтэц байнга өөрчлөгддөг тул зарим талбар (үнэ, сонголт) хуулагдахгүй байж
            болно. Тэр үед доор гараар бөглөнө. Бараа ноорог болж үүсэх тул нийтлэхээсээ өмнө шалгана.
          </p>

          <TaobaoImportForm categories={categoryOptions} pricing={settings.pricing ?? {}} />
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
