import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { getCustomer, safeNext } from '@/lib/customerAuth'

import { AuthForm } from '../AuthForm'

export const metadata = { title: 'Нэвтрэх | Anime Shop', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams
  const target = safeNext(next)
  if (await getCustomer()) redirect(target)

  return (
    <section className="auth-page">
      <h1>Нэвтрэх</h1>
      <p className="muted">Захиалгуудаа аль ч утас, компьютероос харна.</p>
      <AuthForm mode="login" next={target === '/account' ? undefined : target} />
      <p className="muted auth-guest">
        Бүртгэлгүй захиалсан уу? <Link href="/orders">Энэ төхөөрөмжийн захиалгууд</Link>
      </p>
    </section>
  )
}
