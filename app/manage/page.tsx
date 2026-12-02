import Link from 'next/link'
import { ErrorBanner } from '@/components/error-banner'
import { PropertyForm } from '@/components/property-form'
import { getManageTree } from '@/db/queries'
import { formatCount, formatTaka, translate } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function ManagePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  await requireSession()
  const [params, lang, tree] = await Promise.all([searchParams, getLang(), getManageTree()])
  const dict = translate(lang)

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{dict.manageTitle}</h1>

      <ErrorBanner message={errorMessage(params.error, dict)} />

      <details className="rounded-xl border border-gray-200 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold">+ {dict.addProperty}</summary>
        <div className="mt-4">
          <PropertyForm lang={lang} />
        </div>
      </details>

      {tree.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-lg">
          {dict.noProperties}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tree.map((property) => {
            const rent = property.units.reduce((sum, unit) => sum + unit.monthlyRent, 0)
            return (
              <li key={property.id}>
                <Link
                  href={`/manage/properties/${property.id}`}
                  className="block min-h-16 rounded-xl border border-gray-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold">{property.name}</p>
                      <p className="text-base text-gray-600">
                        {property.type === 'building' ? dict.building : dict.tinShed}
                        {property.address ? ` · ${property.address}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-500">{dict.unit}</p>
                      <p className="text-base font-semibold">{formatCount(property.units.length, lang)}</p>
                    </div>
                  </div>
                  {rent > 0 ? (
                    <p className="mt-2 text-sm text-gray-600">
                      {dict.monthlyRent}: {formatTaka(rent, lang)}
                    </p>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
