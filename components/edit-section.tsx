import type { ReactNode } from 'react'

export function EditSection({
  label,
  open = false,
  children,
}: {
  label: string
  open?: boolean
  children: ReactNode
}) {
  return (
    <details open={open} className="rounded-xl border border-gray-300 bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-lg">
          ✎
        </span>
        {label}
      </summary>
      <div className="border-t border-gray-200 p-4">{children}</div>
    </details>
  )
}
