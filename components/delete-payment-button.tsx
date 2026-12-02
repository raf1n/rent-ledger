'use client'

export function DeletePaymentButton({ label }: { label: string }) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(`${label}?`)) event.preventDefault()
      }}
      className="shrink-0 text-sm font-medium text-overdue underline"
    >
      {label}
    </button>
  )
}
