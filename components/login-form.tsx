'use client'

import { useActionState } from 'react'
import { login, type LoginState } from '@/app/login/actions'
import { translate, type Lang } from '@/lib/i18n'

const initialState: LoginState = { error: null }

export function LoginForm({ lang }: { lang: Lang }) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(login, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label htmlFor="pin" className="text-lg font-medium">
        {dict.pinLabel}
      </label>
      <input
        id="pin"
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        required
        autoFocus
        className="h-14 rounded-xl border border-gray-300 px-4 text-lg outline-none focus:border-overdue"
      />
      {state.error ? (
        <p role="alert" className="text-base font-medium text-overdue">
          {dict.wrongPin}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-14 rounded-xl bg-overdue px-4 text-lg font-semibold text-white disabled:opacity-60"
      >
        {dict.loginSubmit}
      </button>
    </form>
  )
}
