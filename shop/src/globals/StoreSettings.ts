import type { GlobalConfig } from 'payload'

import { isAdmin } from '../access'
import { toPolygons } from '../lib/geo'

/** Хоосон эсвэл https:// холбоос */
const httpsUrl = (value: unknown) => {
  if (value == null || value === '') return true
  try {
    return new URL(String(value)).protocol === 'https:' ? true : 'https:// -ээр эхэлсэн холбоос оруулна уу'
  } catch {
    return 'Холбоос буруу байна. Жишээ: https://facebook.com/tanii-huudas'
  }
}

export const StoreSettings: GlobalConfig = {
  slug: 'store-settings',
  label: 'Дэлгүүрийн тохиргоо',
  access: { read: () => true, update: isAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Холбоо барих',
          description: 'Сайтын доод хэсэг (footer) болон "Хэрхэн захиалах вэ" хуудсанд харагдана. Хоосон талбар харагдахгүй.',
          fields: [
            {
              name: 'contact',
              type: 'group',
              label: false,
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'phone', type: 'text', label: 'Утас', admin: { description: 'Жишээ: 9911 2233' } },
                    { name: 'email', type: 'email', label: 'И-мэйл' },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'facebookUrl', type: 'text', label: 'Facebook хуудас', validate: httpsUrl },
                    { name: 'instagramUrl', type: 'text', label: 'Instagram', validate: httpsUrl },
                  ],
                },
                {
                  name: 'hours',
                  type: 'text',
                  label: 'Ажлын цаг',
                  admin: { description: 'Жишээ: Даваа–Баасан 10:00–19:00. Чатанд хариулах цаг' },
                },
              ],
            },
            {
              name: 'returnPolicy',
              type: 'textarea',
              label: 'Буцаалт, солилтын нөхцөл',
              admin: {
                description:
                  '"Хэрхэн захиалах вэ" хуудсанд харагдана. Урьдчилсан захиалгын бараа тул ямар тохиолдолд буцаах, солих боломжтойг тодорхой бичнэ үү. Хоосон бол харагдахгүй',
              },
            },
          ],
        },
        {
          label: 'Төлбөр',
          fields: [
            {
              name: 'bank',
              type: 'group',
              label: 'Төлбөр хүлээн авах данс',
              admin: {
                description:
                  'Захиалгын хуудсанд хэрэглэгчид харагдана. Хэрэглэгч энэ данс руу шилжүүлж, гүйлгээний утгад захиалгын кодоо бичнэ.',
              },
              fields: [
                { name: 'bankName', type: 'text', label: 'Банкны нэр' },
                { name: 'accountNumber', type: 'text', label: 'Дансны дугаар' },
                { name: 'accountHolder', type: 'text', label: 'Данс эзэмшигчийн нэр' },
              ],
            },
            {
              name: 'paymentWindowHours',
              type: 'number',
              defaultValue: 24,
              min: 1,
              label: 'Төлбөр хүлээх хугацаа (цаг)',
              admin: { description: 'Энэ хугацаанд төлөгдөөгүй захиалга автоматаар цуцлагдана' },
            },
          ],
        },
        {
          label: 'Хүргэлт',
          fields: [
            {
              name: 'deliveryZones',
              type: 'array',
              label: 'Хүргэлтийн бүс',
              labels: { singular: 'Бүс', plural: 'Бүсүүд' },
              admin: { description: 'Хэрэглэгч checkout дээр бүсээ сонгоно' },
              fields: [
                { name: 'name', type: 'text', required: true, label: 'Нэр' },
                {
                  name: 'description',
                  type: 'text',
                  label: 'Тайлбар',
                  admin: { description: 'Жишээ: Баянгол, Сүхбаатар, Чингэлтэй ...' },
                },
                { name: 'feeMnt', type: 'number', required: true, min: 0, label: 'Төлбөр (₮)' },
                {
                  name: 'area',
                  type: 'json',
                  label: 'Бүсийн хил (GeoJSON)',
                  admin: {
                    description:
                      'geojson.io дээр бүсийн хилийг олон өнцөгтөөр зурж, баруун талын JSON-ийг бүхэлд нь хуулж энд тавина. ' +
                      'Хэрэглэгчийн тавьсан цэг аль бүсийн хил дотор байгааг автоматаар олно. ' +
                      'Нэг бүсийг хоосон үлдээвэл "бусад бүх газар" гэж тооцогдоно (жишээ: хотын зах). ' +
                      'Бүх бүс хоосон бол хэрэглэгч бүсээ өөрөө сонгоно.',
                  },
                  validate: (value: unknown) => {
                    if (value == null || value === '') return true
                    return toPolygons(value)
                      ? true
                      : 'Polygon, MultiPolygon, Feature эсвэл FeatureCollection хэлбэрийн GeoJSON оруулна уу'
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Үнэ тооцоо',
          description:
            'Taobao импортын үед санал болгох зарах үнэ = (¥ өртөг × ханш + карго) × (1 + ашиг%), дээш бүхэлчилнэ. Импортын дараа үнийг гараар засаж болно.',
          fields: [
            {
              name: 'pricing',
              type: 'group',
              label: false,
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'cnyToMnt',
                      type: 'number',
                      min: 0,
                      label: 'Юанийн ханш (1¥ = ?₮)',
                      admin: { description: 'Агент эсвэл банкны бодит ханшаа оруулна' },
                    },
                    {
                      name: 'cargoPerItemMnt',
                      type: 'number',
                      min: 0,
                      defaultValue: 0,
                      label: 'Нэг барааны карго (₮)',
                      admin: { description: 'Ойролцоо дундаж. Импорт бүр дээр өөрчилж болно' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'marginPercent', type: 'number', min: 0, defaultValue: 40, label: 'Ашиг (%)' },
                    {
                      name: 'roundToMnt',
                      type: 'number',
                      min: 1,
                      defaultValue: 1000,
                      label: 'Бүхэлчлэх (₮)',
                      admin: { description: '1000 бол 27,340₮ → 28,000₮' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Хэмжээ',
          fields: [
            {
              name: 'sizeExchangeNote',
              type: 'textarea',
              label: 'Хэмжээ солих журам',
              admin: {
                description:
                  'Хэмжээний хүснэгттэй барааны хуудсанд харагдана. Хоосон бол харагдахгүй',
              },
            },
          ],
        },
      ],
    },
  ],
}
