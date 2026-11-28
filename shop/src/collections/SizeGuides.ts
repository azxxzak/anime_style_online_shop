import type { CollectionConfig } from 'payload'

import { publicRead } from '../access'

// Хэмжээний хүснэгт. Нэг хүснэгтийг олон бараанд дахин ашиглана
// (жишээ: "Oversized hoodie", "Эмэгтэй пүүз").
export const SizeGuides: CollectionConfig = {
  slug: 'size-guides',
  labels: { singular: 'Хэмжээний хүснэгт', plural: 'Хэмжээний хүснэгтүүд' },
  admin: { useAsTitle: 'title' },
  access: publicRead,
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Нэр' },
    {
      name: 'columns',
      type: 'text',
      required: true,
      label: 'Баганууд',
      admin: { description: 'Таслалаар тусгаарла. Жишээ: Хэмжээ, Цээж (см), Урт (см), Мөр (см)' },
    },
    {
      name: 'rows',
      type: 'array',
      label: 'Мөрүүд',
      minRows: 1,
      fields: [
        {
          name: 'cells',
          type: 'text',
          required: true,
          label: 'Утгууд',
          admin: { description: 'Баганын дарааллаар, таслалаар. Жишээ: M, 112, 70, 52' },
        },
      ],
    },
    {
      name: 'note',
      type: 'textarea',
      label: 'Тэмдэглэл',
      admin: { description: 'Жишээ: Хятад хэмжээ жижиг тул нэг размер том авахыг зөвлөж байна' },
    },
  ],
}
