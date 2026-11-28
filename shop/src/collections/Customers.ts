import { APIError, type CollectionConfig } from 'payload'

import { adminOnly, isStaffUser } from '../access'

/** Нэвтрэлтийн токен хүчинтэй хугацаа (секунд). Cookie-ийн maxAge-тэй ижил байна. */
export const CUSTOMER_SESSION_SECONDS = 60 * 60 * 24 * 30

// REST/GraphQL-ээр хийхийг хориглох үйлдлүүд. Нэвтрэх, бүртгүүлэх нь зөвхөн
// дэлгүүрийн server action-аар явна (тэнд IP-ээр хурд хязгаарлаж, cookie-г бид тавина).
const LOCAL_ONLY_OPERATIONS = new Set(['login', 'create', 'refresh', 'forgotPassword', 'resetPassword'])

/**
 * Худалдан авагчийн бүртгэл. Утасны дугаар (username) + нууц үгээр нэвтэрнэ.
 * Утсыг SMS-ээр баталгаажуулдаггүй тул утсаар нь захиалга автоматаар холбохгүй:
 * хэрэглэгч өөрийн захиалсан захиалгыг (код + нууц түлхүүр) л бүртгэлдээ нэмнэ.
 */
export const Customers: CollectionConfig = {
  slug: 'customers',
  labels: { singular: 'Хэрэглэгч', plural: 'Хэрэглэгчид' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'username', 'createdAt'],
    listSearchableFields: ['name', 'username'],
    description:
      'Нууц үгээ мартсан хэрэглэгчийн мэдээллийг нээгээд "Нууц үг солих"-оор шинийг тавьж, утсаар хэлж өгнө.',
  },
  auth: {
    loginWithUsername: { allowEmailLogin: false, requireEmail: false, requireUsername: true },
    tokenExpiration: CUSTOMER_SESSION_SECONDS,
    // Бүртгэл түгжихийн оронд нэвтрэх action дээр утас+IP-ээр хурд хязгаарлана (account/actions.ts)
    maxLoginAttempts: 0,
  },
  // Admin panel-ийн хадгалах товч REST ашигладаг тул endpoint-уудыг унтраахгүй, харин зөвхөн ажилтанд нээнэ
  access: adminOnly,
  graphQL: false,
  hooks: {
    beforeOperation: [
      ({ operation, req }) => {
        if (req.payloadAPI !== 'local' && LOCAL_ONLY_OPERATIONS.has(operation) && !isStaffUser(req.user)) {
          throw new APIError('Not allowed', 403)
        }
      },
    ],
  },
  fields: [{ name: 'name', type: 'text', required: true, maxLength: 80, label: 'Нэр' }],
}
