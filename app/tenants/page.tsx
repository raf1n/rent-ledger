import Link from 'next/link'
import { Money } from '@/components/money'
import { StatusBadge } from '@/components/status-badge'
import { getDashboard } from '@/db/queries'
import { translate } from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function TenantsPage() {
  await requireSession()
  const [lang, entries] = await Promise.all([getLang(), getDashboard()])
  const dict = translate(lang)

  const active = entries.filter((entry) => entry.moveOutDate === null)
  const movedOut = entries.filter((entry) => entry.moveOutDate !== null)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{dict.tenants}</h1>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <p className="text-lg font-medium">{dict.noTenants}</p>
          <Link href="/manage" className="mt-2 inline-block text-base text-overdue underline">
            {dict.addTenantsFirst}
          </Link>
        </div>
      ) : null}

      <ul className="flex flex-col gap-2">
        {active.map((entry) => (
          <li key={entry.tenantId}>
            <Link
              href={`/tenants/${entry.tenantId}`}
              className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{entry.tenantName}</p>
                <p className="text-base text-gray-600">
                  {entry.unitLabel} · {entry.propertyName}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge state={entry.summary.state} lang={lang} />
                <Money amount={entry.summary.totalDue} lang={lang} className="text-base" />
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {movedOut.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-gray-700">{dict.movedOutOn}</h2>
          <ul className="flex flex-col gap-2">
            {movedOut.map((entry) => (
              <li key={entry.tenantId}>
                <Link
                  href={`/tenants/${entry.tenantId}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{entry.tenantName}</p>
                    <p className="text-base text-gray-600">
                      {entry.unitLabel} · {entry.propertyName}
                    </p>
                  </div>
                  <Money amount={entry.summary.totalDue} lang={lang} className="text-base" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
