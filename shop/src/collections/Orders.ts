import type { CollectionConfig } from 'payload'

import { adminOnly } from '../access'

export const ORDER_STATUSES = [
  { label: 'Төлбөр хүлээгдэж байна', value: 'pending_payment' },
  { label: 'Төлбөр баталгаажсан', value: 'paid' },
  { label: 'Захиалсан', value: 'ordered' },
  { label: 'Замд яваа', value: 'shipping' },
  { label: 'Улаанбаатарт ирсэн', value: 'arrived' },
  { label: 'Хүргэгдсэн', value: 'delivered' },
  { label: 'Цуцлагдсан', value: 'cancelled' },
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]['value']

// Захиалгыг зөвхөн сервер (checkout action) overrideAccess-ээр үүсгэнэ.
// REST/GraphQL-ээр олон нийт унших, үүсгэх, засах боломжгүй.
export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: { singular: 'Захиалга', plural: 'Захиалгууд' },
  admin: {
    useAsTitle: 'code',
    defaultColumns: ['code', 'status', 'taobaoLinks', 'totalMnt', 'customerName', 'customerPhone', 'createdAt'],
    listSearchableFields: ['code', 'customerPhone', 'customerName'],
    description:
      'Банкны апп-аасаа гүйлгээний утга дахь код болон дүнг шалгаад, төлөвийг "Төлбөр баталгаажсан" болгоно. Хэрэглэгчийн screenshot-д бүү итгэ.',
  },
  defaultSort: '-createdAt',
  access: adminOnly,
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        // Төлөв "paid" болох үед цагийг тэмдэглэнэ
        if (data.status === 'paid' && originalDoc?.status !== 'paid' && !data.paidAt) {
          data.paidAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'code',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Захиалгын код',
      admin: { readOnly: true, description: 'Хэрэглэгч гүйлгээний утгад бичнэ' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending_payment',
      index: true,
      label: 'Төлөв',
      options: [...ORDER_STATUSES],
      admin: { position: 'sidebar' },
    },
    {
      name: 'expiresAt',
      type: 'date',
      label: 'Төлбөрийн эцсийн хугацаа',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'paidAt',
      type: 'date',
      label: 'Төлбөр баталгаажсан огноо',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      // Нэвтэрсэн хэрэглэгч захиалсан, эсвэл зочноор захиалаад дараа нь бүртгэлдээ нэмсэн
      name: 'customer',
      type: 'relationship',
      relationTo: 'customers',
      index: true,
      label: 'Бүртгэл',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'adminNote',
      type: 'textarea',
      label: 'Дотоод тэмдэглэл',
      admin: { position: 'sidebar', description: 'Taobao захиалгын дугаар, карго гэх мэт' },
    },
    {
      type: 'row',
      fields: [
        { name: 'subtotalMnt', type: 'number', required: true, label: 'Барааны дүн (₮)', admin: { readOnly: true } },
        { name: 'deliveryFeeMnt', type: 'number', required: true, label: 'Хүргэлт (₮)', admin: { readOnly: true } },
        { name: 'totalMnt', type: 'number', required: true, label: 'Нийт (₮)', admin: { readOnly: true } },
      ],
    },
    {
      // Хадгалагдахгүй талбар: бараа бүрийг Taobao дээр нээх товч, хятад SKU-г харуулна
      name: 'taobaoLinks',
      type: 'ui',
      label: 'Taobao',
      admin: {
        components: {
          Field: '/components/admin/OrderTaobaoLinks#OrderTaobaoLinks',
          Cell: '/components/admin/OrderTaobaoLinks#OrderTaobaoCell',
        },
      },
    },
    {
      name: 'items',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Бараанууд',
      admin: { readOnly: true },
      fields: [
        { name: 'product', type: 'relationship', relationTo: 'products', label: 'Бараа' },
        // Захиалгын үеийн мэдээллийг хуулж хадгална. Дараа нь бараа өөрчлөгдсөн ч захиалга хэвээр.
        { name: 'title', type: 'text', required: true, label: 'Нэр' },
        { name: 'optionsLabel', type: 'text', label: 'Сонголт' },
        { name: 'options', type: 'json', label: 'Сонголт (JSON)', admin: { hidden: true } },
        { name: 'unitPriceMnt', type: 'number', required: true, label: 'Нэгж үнэ (₮)' },
        { name: 'qty', type: 'number', required: true, label: 'Тоо' },
        { name: 'lineTotalMnt', type: 'number', required: true, label: 'Дүн (₮)' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Хэрэглэгч ба хүргэлт',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'customerName', type: 'text', required: true, label: 'Нэр' },
            { name: 'customerPhone', type: 'text', required: true, index: true, label: 'Утас' },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'deliveryZone', type: 'text', required: true, label: 'Хүргэлтийн бүс' },
            { name: 'district', type: 'text', required: true, label: 'Дүүрэг' },
            { name: 'khoroo', type: 'text', label: 'Хороо' },
          ],
        },
        { name: 'address', type: 'textarea', required: true, label: 'Дэлгэрэнгүй хаяг' },
        {
          // Дараагийн шатанд газрын зураг дээр цэг тавьж хүргэлтийн үнийг тооцоход ашиглана
          type: 'row',
          fields: [
            { name: 'lat', type: 'number', label: 'Өргөрөг', admin: { readOnly: true } },
            { name: 'lng', type: 'number', label: 'Уртраг', admin: { readOnly: true } },
          ],
        },
        {
          name: 'mapLink',
          type: 'text',
          label: 'Газрын зураг (хүргэгчид илгээх)',
          admin: { readOnly: true },
        },
        { name: 'customerNote', type: 'textarea', label: 'Хэрэглэгчийн тэмдэглэл' },
      ],
    },
    {
      // Захиалгын хуудсыг нэвтрэлтгүйгээр харах нууц түлхүүр. Admin-д ч харуулахгүй.
      name: 'accessToken',
      type: 'text',
      required: true,
      admin: { hidden: true },
      access: { read: () => false, update: () => false },
    },
  ],
}
