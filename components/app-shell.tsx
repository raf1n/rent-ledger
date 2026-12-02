'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Dict, Lang } from '@/lib/i18n'
import { BottomNav } from './bottom-nav'
import { LangToggle } from './lang-toggle'

export function AppShell({
  lang,
  dict,
  children,
}: {
  lang: Lang
  dict: Dict
  children: React.ReactNode
}) {
  const pathname = usePathname()

  if (pathname === '/login') return <>{children}</>

  return (
    <div className="flex h-dvh flex-col bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/" className="text-lg font-bold">
            {dict.appName}
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/manage"
              className="text-base font-medium text-gray-700 underline-offset-4 hover:underline"
            >
              {dict.manage}
            </Link>
            <LangToggle lang={lang} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {children}
      </main>

      <BottomNav dict={dict} />
    </div>
  )
}
