'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

export function TaobaoNavLink() {
  const active = usePathname() === '/admin/taobao-import'
  return (
    <Link
      href="/admin/taobao-import"
      className="nav__link"
      aria-current={active ? 'page' : undefined}
      style={{ fontWeight: active ? 600 : undefined, display: 'block', padding: '4px 0' }}
    >
      Taobao импорт
    </Link>
  )
}
