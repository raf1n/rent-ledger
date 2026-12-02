import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DeletePaymentButton } from '@/components/delete-payment-button'
import { getTenantLedger } from '@/db/queries'
import {
  formatDate,
  formatMonth,
  formatTaka,
  statusLabel,
  toBanglaDigits,
  translate,
  type Dict,
  type Lang,
} from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import type { LedgerRow, MonthStatus } from '@/lib/rent-ledger'
import { requireSession } from '@/lib/session'
import { deletePayment } from './actions'

export const dynamic = 'force-dynamic'

const statusStyles: Record<MonthStatus, string> = {
  paid: 'border-paid bg-paid/10 text-paid',
  partial: 'border-due bg-due/15 text-amber-700',
  unpaid: 'border-gray-300 bg-gray-100 text-gray-600',
  late: 'border-overdue bg-overdue/10 text-overdue',
}

function StatusPill({ status, lang }: { status: MonthStatus; lang: Lang }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold ${statusStyles[status]}`}
    >
      {statusLabel(status, lang)}
    </span>
  )
}

function PaymentList({
  row,
  tenantId,
  lang,
  dict,
}: {
  row: LedgerRow
  tenantId: number
  lang: Lang
  dict: Dict
}) {
  if (row.payments.length === 0) return null

  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm text-gray-600">
        {row.payments.length} {dict.payments}
      </summary>
      <ul className="mt-2 flex flex-col gap-2">
        {row.payments.map((payment) => (
          <li
            key={payment.id}
            className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2"
          >
            <span className="text-sm text-gray-700">
              {formatTaka(payment.amount, lang)} · {formatDate(payment.paidOn, lang)}
              {payment.note ? ` · ${payment.note}` : ''}
            </span>
            <form action={deletePayment}>
              <input type="hidden" name="paymentId" value={payment.id} />
              <input type="hidden" name="tenantId" value={tenantId} />
              <DeletePaymentButton label={dict.deletePayment} />
            </form>
          </li>
        ))}
      </ul>
    </details>
  )
}

function DateCell({ row, lang }: { row: LedgerRow; lang: Lang }) {
  if (!row.paidOn) return <span className="text-gray-400">—</span>
  return (
    <span>
      {formatDate(row.paidOn, lang)}
      {row.isLate ? (
        <span className="ml-1 rounded bg-due/20 px-1 text-xs font-semibold text-amber-700">
          {statusLabel('late', lang)}
        </span>
      ) : null}
    </span>
  )
}

export default async function TenantLedgerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireSession()
  const { id } = await params
  const tenantId = Number(id)
  if (!Number.isSafeInteger(tenantId)) notFound()

  const [lang, view] = await Promise.all([getLang(), getTenantLedger(tenantId)])
  if (!view) notFound()

  const dict = translate(lang)

  return (
    <div className="flex flex-col gap-5">
      <Link href="/tenants" className="text-base text-gray-600 underline">
        {dict.back}
      </Link>

      <header className="rounded-xl border border-gray-200 bg-white p-4">
        <h1 className="text-2xl font-bold">{view.tenantName}</h1>
        <p className="text-base text-gray-600">
          {view.unitLabel} · {view.propertyName}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-base">
          <div>
            <dt className="text-sm text-gray-500">{dict.monthlyRent}</dt>
            <dd className="font-semibold">{formatTaka(view.monthlyRent, lang)}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">{dict.phone}</dt>
            <dd className="font-semibold">{view.phone ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">{dict.moveInDate}</dt>
            <dd className="font-semibold">{formatDate(view.moveInDate, lang)}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">{dict.moveOutDate}</dt>
            <dd className="font-semibold">
              {view.moveOutDate ? formatDate(view.moveOutDate, lang) : '—'}
            </dd>
          </div>
        </dl>
      </header>

      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-sm text-gray-500">{dict.totalDue}</p>
          <p className={`text-lg font-bold ${view.summary.totalDue > 0 ? 'text-overdue' : 'text-paid'}`}>
            {formatTaka(view.summary.totalDue, lang)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-sm text-gray-500">{dict.monthsBehind}</p>
          <p className="text-lg font-bold">
            {lang === 'bn'
              ? toBanglaDigits(String(view.summary.monthsBehind))
              : view.summary.monthsBehind}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-sm text-gray-500">{dict.lastPaid}</p>
          <p className="text-lg font-bold">
            {view.summary.lastPaidOn ? formatDate(view.summary.lastPaidOn, lang) : '—'}
          </p>
        </div>
      </section>

      <ul className="flex flex-col gap-2 md:hidden">
        {view.rows.map((row) => (
          <li key={row.month} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-lg font-semibold">{formatMonth(row.month, lang)}</p>
              <StatusPill status={row.status} lang={lang} />
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-base">
              <div>
                <dt className="text-sm text-gray-500">{dict.ledgerExpected}</dt>
                <dd className="font-semibold">{formatTaka(row.expected, lang)}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">{dict.ledgerPaid}</dt>
                <dd className="font-semibold">{formatTaka(row.paid, lang)}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">{dict.ledgerDate}</dt>
                <dd className="font-semibold">
                  <DateCell row={row} lang={lang} />
                </dd>
              </div>
            </dl>
            <PaymentList row={row} tenantId={view.tenantId} lang={lang} dict={dict} />
          </li>
        ))}
      </ul>

      <div className="hidden overflow-hidden rounded-xl border border-gray-200 bg-white md:block">
        <table className="w-full text-left">
          <thead className="bg-gray-50 text-base text-gray-600">
            <tr>
              <th className="px-4 py-3 font-medium">{dict.ledgerMonth}</th>
              <th className="px-4 py-3 text-right font-medium">{dict.ledgerExpected}</th>
              <th className="px-4 py-3 text-right font-medium">{dict.ledgerPaid}</th>
              <th className="px-4 py-3 font-medium">{dict.ledgerDate}</th>
              <th className="px-4 py-3 font-medium">{dict.ledgerStatus}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={row.month} className="border-t border-gray-100 align-top">
                <td className="px-4 py-3 font-semibold">{formatMonth(row.month, lang)}</td>
                <td className="px-4 py-3 text-right">{formatTaka(row.expected, lang)}</td>
                <td className="px-4 py-3 text-right">{formatTaka(row.paid, lang)}</td>
                <td className="px-4 py-3">
                  <DateCell row={row} lang={lang} />
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={row.status} lang={lang} />
                </td>
                <td className="px-4 py-3">
                  <PaymentList row={row} tenantId={view.tenantId} lang={lang} dict={dict} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
