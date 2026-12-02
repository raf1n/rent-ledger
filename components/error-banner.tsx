export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p
      role="alert"
      className="rounded-xl border border-overdue bg-overdue/10 p-4 text-base font-medium text-overdue"
    >
      {message}
    </p>
  )
}
