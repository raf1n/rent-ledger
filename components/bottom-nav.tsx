'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Dict } from '@/lib/i18n'

function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

export function BottomNav({ dict }: { dict: Dict }) {
  const pathname = usePathname()

  const items = [
    { href: '/', label: dict.dashboard, icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
    { href: '/pay', label: dict.pay, icon: 'M12 5v14M5 12h14' },
    { href: '/tenants', label: dict.tenants, icon: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M17 11a3 3 0 1 0 0-6M21 19v-1a3 3 0 0 0-2-2.8' },
    { href: '/reports', label: dict.reports, icon: 'M4 20V10M10 20V4M16 20v-6M22 20H2' },
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white md:static md:mx-auto md:mt-6 md:max-w-3xl md:rounded-xl md:border">
      <ul className="mx-auto flex w-full max-w-3xl items-stretch justify-around">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1 text-sm font-medium ${
                  active ? 'text-overdue' : 'text-gray-500'
                }`}
              >
                <Icon path={item.icon} />
                <span className="leading-tight">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
