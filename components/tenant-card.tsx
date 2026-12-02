import Link from 'next/link'
import type { DashboardEntry } from '@/db/queries'
import { monthsBehindLabel, type Dict, type Lang } from '@/lib/i18n'
import { Money } from './money'
import { StatusBadge } from './status-badge'

const borderFor = {
  paid_up: 'border-l-paid',
  current_only: 'border-l-due',
  behind: 'border-l-overdue',
} as const

export function TenantCard({
  entry,
  lang,
  dict,
}: {
  entry: DashboardEntry
  lang: Lang
  dict: Dict
}) {
  const { summary } = entry

  return (
    <Link
      href={`/tenants/${entry.tenantId}`}
      className={`block rounded-xl border border-gray-200 border-l-4 bg-white p-4 shadow-sm ${borderFor[summary.state]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{entry.tenantName}</p>
          <p className="text-base text-gray-600">
            {entry.unitLabel} · {entry.propertyName}
          </p>
        </div>
        <StatusBadge state={summary.state} lang={lang} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{dict.dueAmount}</p>
          <Money
            amount={summary.totalDue}
            lang={lang}
            className={`text-xl font-bold ${summary.totalDue > 0 ? 'text-overdue' : 'text-paid'}`}
          />
        </div>
        {summary.monthsBehind > 0 ? (
          <p className="text-base font-medium text-overdue">
            {monthsBehindLabel(summary.monthsBehind, lang)}
          </p>
        ) : null}
      </div>
    </Link>
  )
}
