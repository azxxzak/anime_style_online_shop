import { redirect } from 'next/navigation'
import React from 'react'

import { getCustomer, safeNext } from '@/lib/customerAuth'

import { AuthForm } from '../AuthForm'

export const metadata = { title: 'Бүртгүүлэх | Anime Shop', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const { next } = await searchParams
  const target = safeNext(next)
  if (await getCustomer()) redirect(target)

  return (
    <section className="auth-page">
      <h1>Бүртгүүлэх</h1>
      <p className="muted">
        Бүртгэлтэй бол захиалгаа аль ч төхөөрөмжөөс харж, дараагийн удаа хаягаа дахин бичихгүй.
      </p>
      <AuthForm mode="register" next={target === '/account' ? undefined : target} />
    </section>
  )
}
