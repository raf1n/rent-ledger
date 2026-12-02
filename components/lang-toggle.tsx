'use client'

import { useTransition } from 'react'
import { setLang } from '@/app/actions'
import type { Lang } from '@/lib/i18n'

export function LangToggle({ lang }: { lang: Lang }) {
  const [pending, startTransition] = useTransition()
  const next: Lang = lang === 'bn' ? 'en' : 'bn'

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => void setLang(next))}
      className="h-11 rounded-lg border border-gray-300 px-3 text-base font-medium text-gray-700 disabled:opacity-60"
    >
      {lang === 'bn' ? 'English' : 'বাংলা'}
    </button>
  )
}
