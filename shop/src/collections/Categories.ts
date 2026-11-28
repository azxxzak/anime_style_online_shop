import type { CollectionConfig, Where } from 'payload'

import { publicRead } from '../access'

// Хоёр түвшний ангилал: "Хувцас" > "Hoodie", "Аксессуар" > "Утасны гэр" гэх мэт.
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Ангилал', plural: 'Ангиллууд' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'parent', 'order'] },
  access: publicRead,
  defaultSort: 'order',
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Нэр' },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Slug',
      admin: { description: 'URL-д орох нэр, жишээ: hoodies' },
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Эцэг ангилал',
      admin: { description: 'Хоосон бол үндсэн ангилал болно' },
      // Зөвхөн үндсэн ангиллыг эцэг болгож сонгоно (2 түвшнээс гүнзгийрэхгүй), өөрийгөө биш
      filterOptions: ({ id }): Where => {
        const and: Where[] = [{ parent: { exists: false } }]
        if (id) and.push({ id: { not_equals: id } })
        return { and }
      },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 100,
      label: 'Дараалал',
      admin: { position: 'sidebar', description: 'Бага тоо түрүүнд харагдана' },
    },
  ],
}
