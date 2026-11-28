import type { CollectionConfig } from 'payload'

import { adminOnly } from '../access'

/** Дэлгүүрийн ажилтан (admin panel). Худалдан авагч энд биш, customers collection-д. */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Ажилтан', plural: 'Ажилтнууд' },
  admin: {
    useAsTitle: 'email',
  },
  auth: true,
  // Хэрэглэгч (customer) токеноороо ажилтны жагсаалт харах, шинэ ажилтан үүсгэхгүй
  access: adminOnly,
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
}
