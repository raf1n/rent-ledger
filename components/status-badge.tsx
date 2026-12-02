import { tenantStateLabel, type Lang } from '@/lib/i18n'
import type { TenantState } from '@/lib/rent-ledger'

const badgeStyles: Record<TenantState, string> = {
  paid_up: 'border-paid bg-paid/10 text-paid',
  current_only: 'border-due bg-due/15 text-amber-700',
  behind: 'border-overdue bg-overdue/10 text-overdue',
}

const dotStyles: Record<TenantState, string> = {
  paid_up: 'bg-paid',
  current_only: 'bg-due',
  behind: 'bg-overdue',
}

export function StatusBadge({ state, lang }: { state: TenantState; lang: Lang }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${badgeStyles[state]}`}
    >
      {tenantStateLabel(state, lang)}
    </span>
  )
}

export function StatusDot({ state }: { state: TenantState }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${dotStyles[state]}`}
      aria-hidden="true"
    />
  )
}
