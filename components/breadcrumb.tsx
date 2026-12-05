import Link from 'next/link'

export interface Crumb {
  label: string
  href?: string
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav
      aria-label="breadcrumb"
      className="flex flex-wrap items-center gap-1 text-base text-gray-600"
    >
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-1">
          {index > 0 ? (
            <span aria-hidden="true" className="text-gray-400">
              ›
            </span>
          ) : null}
          {item.href ? (
            <Link href={item.href} className="underline underline-offset-2">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-gray-800">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
