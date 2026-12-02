import Link from 'next/link'
import { PaymentForm } from '@/components/payment-form'
import { getTenantOptions } from '@/db/queries'
import { addMonths, currentMonth, monthsBetween, todayISO } from '@/lib/dates'
import { translate } from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function PayPage() {
  await requireSession()
  const [lang, options] = await Promise.all([getLang(), getTenantOptions()])
  const dict = translate(lang)
  const month = currentMonth()
  const months = monthsBetween(addMonths(month, -23), month)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{dict.paymentTitle}</h1>

      {options.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <p className="text-lg font-medium">{dict.noTenants}</p>
          <Link href="/manage" className="mt-2 inline-block text-base text-overdue underline">
            {dict.addTenantsFirst}
          </Link>
        </div>
      ) : (
        <PaymentForm
          options={options}
          lang={lang}
          today={todayISO()}
          currentMonth={month}
          months={months}
        />
      )}
    </div>
  )
}
