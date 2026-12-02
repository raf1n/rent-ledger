import Link from 'next/link'
import { Money } from '@/components/money'
import { getOutstanding } from '@/db/queries'
import { formatDate, formatMonth, formatTaka, toBanglaDigits, translate } from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function ReportsPage() {
  await requireSession()
  const [lang, entries] = await Promise.all([getLang(), getOutstanding()])
  const dict = translate(lang)
  const total = entries.reduce((sum, entry) => sum + entry.totalDue, 0)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{dict.reportTitle}</h1>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-base text-gray-600">{dict.reportTotal}</p>
        <p className={`text-3xl font-bold ${total > 0 ? 'text-overdue' : 'text-paid'}`}>
          {formatTaka(total, lang)}
        </p>
      </section>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <p className="text-lg font-medium">{dict.reportEmpty}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li key={entry.tenantId}>
              <Link
                href={`/tenants/${entry.tenantId}`}
                className="block min-h-16 rounded-xl border border-gray-200 border-l-4 border-l-overdue bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{entry.tenantName}</p>
                    <p className="text-base text-gray-600">
                      {entry.unitLabel} · {entry.propertyName}
                    </p>
                    {entry.moveOutDate ? (
                      <p className="mt-1 text-sm font-medium text-gray-500">
                        {dict.movedOutOn}: {formatDate(entry.moveOutDate, lang)}
                      </p>
                    ) : null}
                  </div>
                  <Money amount={entry.totalDue} lang={lang} className="text-xl font-bold text-overdue" />
                </div>

                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                  <span>
                    {lang === 'bn' ? toBanglaDigits(String(entry.monthsBehind)) : entry.monthsBehind}{' '}
                    {dict.monthsBehind}
                  </span>
                  {entry.oldestUnpaidMonth ? (
                    <span>
                      {dict.oldestDue}: {formatMonth(entry.oldestUnpaidMonth, lang)}
                    </span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
