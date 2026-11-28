'use client'

import React, { useActionState, useEffect, useRef } from 'react'

import { changePassword, type PasswordField, type PasswordState } from './actions'

/** Миний бүртгэл дээрх "Нууц үг солих" хэсэг */
export function PasswordForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, null)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state?.ok) formRef.current?.reset()
  }, [state])

  const fe = state?.fieldErrors ?? {}
  const err = (k: PasswordField) =>
    fe[k] ? (
      <span className="field-error" id={`pw-${k}-error`}>
        {fe[k]}
      </span>
    ) : null
  const aria = (k: PasswordField) =>
    fe[k] ? { 'aria-invalid': true as const, 'aria-describedby': `pw-${k}-error` } : {}

  return (
    <details className="account-section" open={state ? true : undefined}>
      <summary>Нууц үг солих</summary>
      <form ref={formRef} action={action} className="auth-form form-section" noValidate>
        {/* Нууц үг хадгалагч аль бүртгэлийн нууц үг болохыг таних */}
        <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        <label className="field">
          <span>Одоогийн нууц үг</span>
          <input name="current" type="password" autoComplete="current-password" maxLength={128} required {...aria('current')} />
          {err('current')}
        </label>
        <label className="field">
          <span>Шинэ нууц үг</span>
          <input name="next" type="password" autoComplete="new-password" minLength={8} maxLength={128} required {...aria('next')} />
          {!fe.next && <span className="muted field-help">Дор хаяж 8 тэмдэгт</span>}
          {err('next')}
        </label>
        <label className="field">
          <span>Шинэ нууц үгээ давтах</span>
          <input name="repeat" type="password" autoComplete="new-password" maxLength={128} required {...aria('repeat')} />
          {err('repeat')}
        </label>

        {state?.error && (
          <p className="form-error" role="alert">
            {state.error}
          </p>
        )}
        {state?.ok && (
          <p className="form-success" role="status">
            Нууц үг солигдлоо. Бусад төхөөрөмж дээрх нэвтрэлт хаагдсан.
          </p>
        )}
        <button type="submit" className="cta-link" disabled={pending}>
          {pending ? 'Сольж байна…' : 'Нууц үг солих'}
        </button>
      </form>
    </details>
  )
}
