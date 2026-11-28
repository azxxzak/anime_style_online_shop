import type { Access, FieldAccess, PayloadRequest } from 'payload'

/**
 * Зөвхөн дэлгүүрийн ажилтан (users collection).
 * Хэрэглэгч (customers) нэвтэрсэн үед ч req.user байдаг тул `Boolean(req.user)` хэрэглэж болохгүй:
 * тэгвэл хэрэглэгч REST API-гаар бараа, захиалга, тохиргоог засаж чадна.
 */
export const isStaffUser = (user: PayloadRequest['user'] | null | undefined): boolean =>
  !!user && user.collection === 'users'

export const isAdmin: Access = ({ req }) => isStaffUser(req.user)
export const isAdminField: FieldAccess = ({ req }) => isStaffUser(req.user)

/** Олон нийт уншина, зөвхөн ажилтан засна */
export const publicRead = {
  read: () => true,
  create: isAdmin,
  update: isAdmin,
  delete: isAdmin,
}

/** Бүх үйлдэл зөвхөн ажилтанд */
export const adminOnly = {
  read: isAdmin,
  create: isAdmin,
  update: isAdmin,
  delete: isAdmin,
}
