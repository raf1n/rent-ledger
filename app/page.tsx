import Link from 'next/link'
import { Money } from '@/components/money'
import { StatusBadge } from '@/components/status-badge'
import { TenantCard } from '@/components/tenant-card'
import { getDashboard } from '@/db/queries'
import { formatCount, formatTaka, translate, type Lang } from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

function SummaryHeadline({ totalDue, lang }: { totalDue: number; lang: Lang }) {
  const dict = translate(lang)

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-base text-gray-600">{dict.totalDue}</p>
      <p className={`text-3xl font-bold ${totalDue > 0 ? 'text-overdue' : 'text-paid'}`}>
        {formatTaka(totalDue, lang)}
      </p>
    </section>
  )
}

export default async function DashboardPage() {
  await requireSession()
  const [lang, entries] = await Promise.all([getLang(), getDashboard()])
  const dict = translate(lang)
  const totalDue = entries.reduce((sum, entry) => sum + entry.summary.totalDue, 0)

  return (
    <div className="flex flex-col gap-4">
      <SummaryHeadline totalDue={totalDue} lang={lang} />

      <Link
        href="/pay"
        className="flex h-14 items-center justify-center rounded-xl bg-overdue px-4 text-lg font-semibold text-white shadow-sm"
      >
        {dict.recordPayment}
      </Link>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <p className="text-lg font-medium">{dict.noTenants}</p>
          <Link href="/manage" className="mt-2 inline-block text-base text-overdue underline">
            {dict.addTenantsFirst}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 md:hidden">
            {entries.map((entry) => (
              <TenantCard key={entry.tenantId} entry={entry} lang={lang} dict={dict} />
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-gray-200 bg-white md:block">
            <table className="w-full text-left">
              <thead className="bg-gray-50 text-base text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-medium">{dict.tenants}</th>
                  <th className="px-4 py-3 font-medium">{dict.unit}</th>
                  <th className="px-4 py-3 font-medium">{dict.ledgerStatus}</th>
                  <th className="px-4 py-3 text-right font-medium">{dict.totalDue}</th>
                  <th className="px-4 py-3 text-right font-medium">{dict.monthsBehind}</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.tenantId} className="border-t border-gray-100">
                    <td className="px-4 py-3">
                      <Link href={`/tenants/${entry.tenantId}`} className="font-semibold hover:underline">
                        {entry.tenantName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {entry.unitLabel} · {entry.propertyName}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge state={entry.summary.state} lang={lang} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      <Money amount={entry.summary.totalDue} lang={lang} />
                    </td>
                    <td className="px-4 py-3 text-right">{formatCount(entry.summary.monthsBehind, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
