import type { CollectionConfig } from 'payload'

import { isAdmin, isAdminField, isStaffUser } from '../access'
import { taobaoImportEndpoint } from '../endpoints/taobaoImport'

export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Бараа', plural: 'Бараанууд' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'audience', 'priceMnt', 'status'],
  },
  endpoints: [taobaoImportEndpoint],
  access: {
    // Зөвхөн нийтлэгдсэн барааг олон нийтэд харуулна, админ бүгдийг харна
    read: ({ req }) => (isStaffUser(req.user) ? true : { status: { equals: 'published' } }),
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Нэр' },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Slug',
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      required: true,
      label: 'Төлөв',
      options: [
        { label: 'Ноорог', value: 'draft' },
        { label: 'Нийтлэгдсэн', value: 'published' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Ангилал',
      admin: { description: 'Хамгийн нарийн ангиллыг сонго (жишээ: Hoodie, Хувцас биш)' },
    },
    {
      name: 'audience',
      type: 'select',
      label: 'Хэнд',
      defaultValue: 'unisex',
      options: [
        { label: 'Unisex', value: 'unisex' },
        { label: 'Эрэгтэй', value: 'men' },
        { label: 'Эмэгтэй', value: 'women' },
      ],
      admin: { position: 'sidebar', description: 'Хувцас, гутлын шүүлтүүрт ашиглана' },
    },
    {
      name: 'franchise',
      type: 'text',
      label: 'Франчайз',
      index: true,
      admin: { description: 'Заавал биш. Жишээ: Jujutsu Kaisen. Харажүкү хувцсанд хоосон үлдээ' },
    },
    {
      name: 'priceMnt',
      type: 'number',
      required: true,
      min: 0,
      label: 'Үндсэн үнэ (₮)',
    },
    {
      name: 'images',
      type: 'array',
      label: 'Зураг',
      minRows: 1,
      fields: [{ name: 'image', type: 'upload', relationTo: 'media', required: true }],
    },
    { name: 'description', type: 'richText', label: 'Тайлбар' },
    {
      name: 'detailImages',
      type: 'array',
      label: 'Дэлгэрэнгүй зураг (материал, хэмжилт)',
      maxRows: 40,
      admin: {
        description:
          'Taobao-гийн "图文详情" хэсгийн урт зургууд. Барааны хуудсанд эвхэгддэг хэсэгт харагдана.',
      },
      fields: [{ name: 'image', type: 'upload', relationTo: 'media', required: true }],
    },
    {
      // Хэмжээ, өнгө, утасны загвар гэх мэт. Сонголт бүрээс нэгийг заавал сонгоно.
      name: 'options',
      type: 'array',
      label: 'Сонголтууд (хэмжээ, өнгө, загвар)',
      maxRows: 3,
      admin: {
        description: 'Жишээ: "Хэмжээ" = S, M, L. "Өнгө" = Хар, Цагаан. "Утас" = iPhone 15, iPhone 16',
      },
      fields: [
        { name: 'name', type: 'text', required: true, label: 'Нэр' },
        {
          name: 'values',
          type: 'array',
          required: true,
          minRows: 1,
          label: 'Утгууд',
          fields: [
            { name: 'value', type: 'text', required: true, label: 'Утга' },
            {
              name: 'priceDeltaMnt',
              type: 'number',
              label: 'Нэмэлт үнэ (₮)',
              admin: { description: 'Жишээ: XXL бол +5000. Хоосон бол 0' },
            },
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              label: 'Зураг',
              admin: { description: 'Өнгө, загварын зураг. Сонгоход барааны зураг энэ рүү шилжинэ' },
            },
          ],
        },
      ],
    },
    {
      name: 'sizeGuide',
      type: 'relationship',
      relationTo: 'size-guides',
      label: 'Хэмжээний хүснэгт',
      admin: { description: 'Хувцас, гутал зэрэгт' },
    },
    {
      name: 'licensed',
      type: 'checkbox',
      defaultValue: false,
      label: 'Албан ёсны лицензтэй (官方正版)',
      admin: { position: 'sidebar' },
    },
    {
      name: 'leadTimeDays',
      type: 'number',
      defaultValue: 21,
      label: 'Хүргэлтийн хугацаа (хоног)',
      admin: { position: 'sidebar', description: 'Урьдчилсан захиалгын хугацаа' },
    },
    {
      // Dropship-ийн дотоод мэдээлэл. Олон нийтэд харагдахгүй
      name: 'source',
      type: 'group',
      label: 'Taobao эх сурвалж (дотоод)',
      access: { read: isAdminField },
      fields: [
        { name: 'taobaoUrl', type: 'text', label: 'Taobao холбоос' },
        {
          name: 'itemId',
          type: 'text',
          index: true,
          label: 'Taobao барааны ID',
          admin: { readOnly: true, description: 'Нэг барааг давхар импортлохоос сэргийлнэ' },
        },
        { name: 'costCny', type: 'number', min: 0, label: 'Өртөг (¥)' },
        { name: 'cargoMnt', type: 'number', min: 0, label: 'Карго (₮)' },
        { name: 'sellerName', type: 'text', label: 'Худалдагч' },
        { name: 'originalTitle', type: 'text', label: 'Эх нэр (хятадаар)' },
        {
          name: 'skuNotes',
          type: 'textarea',
          label: 'SKU тэмдэглэл',
          admin: {
            description:
              'Монгол сонголт ↔ Taobao-гийн хятад SKU. Taobao-оос захиалахдаа зөв SKU сонгоход хэрэглэнэ. Жишээ: Хар (намар-өвөл) = 黑色（秋冬款）',
          },
        },
        {
          name: 'importedAt',
          type: 'date',
          label: 'Taobao-оос сүүлд татсан огноо',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
  ],
}
