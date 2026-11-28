'use client'

import Link from 'next/link'
import React, { useActionState, useEffect, useState } from 'react'

import { loadRecentOrders } from '@/lib/recentOrders'

import { type AuthField, type AuthState, login, register } from './actions'

type Mode = 'login' | 'register'

/**
 * Нэвтрэх / бүртгүүлэх form. Утас, нууц үгийг энгийн <input>-ээр авна:
 * shadow DOM доторх талбарыг browser-ийн нууц үг хадгалагч таньдаггүй.
 */
export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === 'login' ? login : register, null)
  // Энэ browser-т хадгалсан зочин захиалгуудыг бүртгэлд нэмэхээр хамт илгээнэ
  const [localOrders, setLocalOrders] = useState('[]')
  const [count, setCount] = useState(0)
  useEffect(() => {
    const list = loadRecentOrders().map(({ code, token }) => ({ code, token }))
    setLocalOrders(JSON.stringify(list))
    setCount(list.length)
  }, [])

  const fe = state?.fieldErrors ?? {}
  const err = (k: AuthField) =>
    fe[k] ? (
      <span className="field-error" id={`auth-${k}-error`}>
        {fe[k]}
      </span>
    ) : null
  const aria = (k: AuthField) =>
    fe[k] ? { 'aria-invalid': true as const, 'aria-describedby': `auth-${k}-error` } : {}

  const other = mode === 'login' ? '/account/register' : '/account/login'
  const otherHref = next ? `${other}?next=${encodeURIComponent(next)}` : other

  return (
    <form action={action} className="auth-form form-section" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <input type="hidden" name="localOrders" value={localOrders} />

      {mode === 'register' && (
        <label className="field">
          <span>Нэр</span>
          <input
            name="name"
            autoComplete="name"
            maxLength={80}
            required
            defaultValue={state?.values?.name}
            {...aria('name')}
          />
          {err('name')}
        </label>
      )}
      <label className="field">
        <span>Утасны дугаар</span>
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          placeholder="99112233"
          maxLength={30}
          required
          defaultValue={state?.values?.phone}
          {...aria('phone')}
        />
        {err('phone')}
      </label>
      <label className="field">
        <span>Нууц үг</span>
        <input
          name="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          minLength={mode === 'register' ? 8 : undefined}
          maxLength={128}
          required
          {...aria('password')}
        />
        {mode === 'register' && !fe.password && <span className="muted field-help">Дор хаяж 8 тэмдэгт</span>}
        {err('password')}
      </label>

      {count > 0 && (
        <p className="muted form-help">
          Энэ дугаараар энэ төхөөрөмжөөс хийсэн захиалгууд бүртгэлд тань нэмэгдэнэ.
        </p>
      )}
      {state?.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="cta-link" disabled={pending}>
        {mode === 'login'
          ? pending
            ? 'Нэвтэрч байна…'
            : 'Нэвтрэх'
          : pending
            ? 'Бүртгэл үүсгэж байна…'
            : 'Бүртгүүлэх'}
      </button>

      <p className="auth-switch">
        {mode === 'login' ? (
          <>
            Бүртгэлгүй юу? <Link href={otherHref}>Бүртгүүлэх</Link>
          </>
        ) : (
          <>
            Бүртгэлтэй юу? <Link href={otherHref}>Нэвтрэх</Link>
          </>
        )}
      </p>
      {mode === 'login' && (
        <p className="muted form-help">
          Нууц үгээ мартсан бол <Link href="/how-to-order#contact">бидэнтэй холбогдоно уу</Link>. Шинэ
          нууц үг тавьж өгнө.
        </p>
      )}
    </form>
  )
}
