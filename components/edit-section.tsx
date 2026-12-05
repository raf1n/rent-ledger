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
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-base font-semibold text-gray-800 [&::-webkit-details-marker]:hidden">
        <span>{label}</span>
        <span aria-hidden="true" className="text-gray-400">
          ▾
        </span>
      </summary>
      <div className="border-t border-gray-200 p-4">{children}</div>
    </details>
  )
}
