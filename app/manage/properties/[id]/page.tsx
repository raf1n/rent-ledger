import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ErrorBanner } from '@/components/error-banner'
import { dangerClass } from '@/components/form-styles'
import { PropertyForm } from '@/components/property-form'
import { UnitForm } from '@/components/unit-form'
import { getManageTree } from '@/db/queries'
import { formatCount, formatTaka, translate } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'
import { deleteProperty } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireSession()
  const [{ id }, query, lang] = await Promise.all([params, searchParams, getLang()])
  const propertyId = Number(id)
  if (!Number.isSafeInteger(propertyId)) notFound()

  const tree = await getManageTree()
  const property = tree.find((entry) => entry.id === propertyId)
  if (!property) notFound()

  const dict = translate(lang)

  return (
    <div className="flex flex-col gap-5">
      <Link href="/manage" className="text-base text-gray-600 underline">
        {dict.back}
      </Link>

      <h1 className="text-2xl font-bold">{property.name}</h1>

      <ErrorBanner message={errorMessage(query.error, dict)} />

      <details className="rounded-xl border border-gray-200 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold">{dict.edit}</summary>
        <div className="mt-4">
          <PropertyForm lang={lang} property={property} />
        </div>
      </details>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{dict.unit}</h2>

        {property.units.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-center">
            {dict.noUnits}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {property.units.map((unit) => (
              <li key={unit.id}>
                <Link
                  href={`/manage/units/${unit.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{unit.label}</p>
                    <p className="text-base text-gray-600">
                      {dict.tenantCount}: {formatCount(unit.tenants.length, lang)}
                    </p>
                  </div>
                  <p className="text-base font-semibold">{formatTaka(unit.monthlyRent, lang)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <details className="rounded-xl border border-gray-200 bg-white p-4">
          <summary className="cursor-pointer text-lg font-semibold">+ {dict.addUnit}</summary>
          <div className="mt-4">
            <UnitForm lang={lang} propertyId={property.id} />
          </div>
        </details>
      </section>

      {property.units.length === 0 ? (
        <form action={deleteProperty}>
          <input type="hidden" name="id" value={property.id} />
          <button type="submit" className={dangerClass}>
            {dict.delete}
          </button>
        </form>
      ) : null}
    </div>
  )
}
