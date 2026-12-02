import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ErrorBanner } from '@/components/error-banner'
import { dangerClass } from '@/components/form-styles'
import { TenantForm } from '@/components/tenant-form'
import { UnitForm } from '@/components/unit-form'
import { getManageTree } from '@/db/queries'
import { todayISO } from '@/lib/dates'
import { formatCount, formatDate, formatTaka, translate } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'
import { deleteUnit } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireSession()
  const [{ id }, query, lang] = await Promise.all([params, searchParams, getLang()])
  const unitId = Number(id)
  if (!Number.isSafeInteger(unitId)) notFound()

  const tree = await getManageTree()
  const found = tree
    .flatMap((property) => property.units.map((unit) => ({ property, unit })))
    .find((entry) => entry.unit.id === unitId)
  if (!found) notFound()

  const { property, unit } = found
  const dict = translate(lang)
  const hasActiveTenant = unit.tenants.some((tenant) => tenant.moveOutDate === null)

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/manage/properties/${property.id}`} className="text-base text-gray-600 underline">
        {dict.back}
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{unit.label}</h1>
        <p className="text-base text-gray-600">
          {property.name} · {formatTaka(unit.monthlyRent, lang)}
        </p>
      </div>

      <ErrorBanner message={errorMessage(query.error, dict)} />

      <details className="rounded-xl border border-gray-200 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold">{dict.edit}</summary>
        <div className="mt-4">
          <UnitForm lang={lang} propertyId={property.id} unit={unit} />
        </div>
      </details>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{dict.tenants}</h2>

        {unit.tenants.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-center">
            {dict.noTenants}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {unit.tenants.map((tenant) => (
              <li key={tenant.id}>
                <Link
                  href={`/manage/tenants/${tenant.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{tenant.name}</p>
                    <p className="text-base text-gray-600">
                      {tenant.phone ?? '—'}
                      {tenant.moveOutDate
                        ? ` · ${dict.movedOutOn} ${formatDate(tenant.moveOutDate, lang)}`
                        : ''}
                    </p>
                  </div>
                  <p className="text-sm text-gray-500">
                    {formatCount(tenant.paymentCount, lang)} {dict.payments}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {hasActiveTenant ? (
          <p className="rounded-xl border border-gray-200 bg-white p-4 text-base text-gray-600">
            {dict.errorUnitOccupied}
          </p>
        ) : (
          <details className="rounded-xl border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer text-lg font-semibold">+ {dict.addTenant}</summary>
            <div className="mt-4">
              <TenantForm lang={lang} unitId={unit.id} today={todayISO()} />
            </div>
          </details>
        )}
      </section>

      {unit.tenants.length === 0 ? (
        <form action={deleteUnit}>
          <input type="hidden" name="id" value={unit.id} />
          <input type="hidden" name="propertyId" value={property.id} />
          <button type="submit" className={dangerClass}>
            {dict.delete}
          </button>
        </form>
      ) : null}
    </div>
  )
}
