import { APIError, type CollectionConfig } from 'payload'

import { adminOnly } from '../access'

/** Дэлгүүрийн ажилтан (admin panel). Худалдан авагч энд биш, customers collection-д. */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Ажилтан', plural: 'Ажилтнууд' },
  admin: {
    useAsTitle: 'email',
  },
  auth: true,
  hooks: {
    // Имэйл илгээх тохиргоо байхгүй тул "нууц үг мартсан" API-г хаана.
    // Нууц үг мартвал: scripts/reset-admin-password.sh
    beforeOperation: [
      ({ args, operation }) => {
        if (operation === 'forgotPassword') {
          throw new APIError('Нууц үг сэргээх боломжгүй. Дэлгүүрийн эзэнд хандана уу.', 403)
        }
        return args
      },
    ],
  },
  // Хэрэглэгч (customer) токеноороо ажилтны жагсаалт харах, шинэ ажилтан үүсгэхгүй
  access: adminOnly,
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
}
