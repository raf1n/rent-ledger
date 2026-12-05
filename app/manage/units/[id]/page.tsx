import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Breadcrumb } from '@/components/breadcrumb'
import { ErrorBanner } from '@/components/error-banner'
import { EditSection } from '@/components/edit-section'
import { dangerButtonClass, dangerClass, disabledNoteClass } from '@/components/form-styles'
import { RentForm } from '@/components/rent-form'
import { TenantForm } from '@/components/tenant-form'
import { UnitForm } from '@/components/unit-form'
import { getManageTree } from '@/db/queries'
import { currentMonth, todayISO } from '@/lib/dates'
import { formatCount, formatDate, formatMonth, formatTaka, translate } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'
import { deleteUnit, removeRentCharge } from '../../actions'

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
  const blocked = unit.tenants.length > 0

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb
        items={[
          { label: dict.manage, href: '/manage' },
          { label: property.name, href: `/manage/properties/${property.id}` },
          { label: unit.label },
        ]}
      />

      <div>
        <h1 className="text-2xl font-bold">{unit.label}</h1>
        <p className="text-base text-gray-600">
          {property.name} · {formatTaka(unit.monthlyRent, lang)}
        </p>
      </div>

      <ErrorBanner message={errorMessage(query.error, dict)} />

      <EditSection label={dict.editUnit}>
        <UnitForm lang={lang} propertyId={property.id} unit={unit} />
      </EditSection>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{dict.changeRent}</h2>
        <details className="rounded-xl border border-gray-300 bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
            <span>+ {dict.changeRent}</span>
            <span aria-hidden="true" className="text-gray-400">
              ▾
            </span>
          </summary>
          <div className="border-t border-gray-200 p-4">
            <RentForm
              lang={lang}
              unitId={unit.id}
              currentRent={unit.monthlyRent}
              currentMonth={currentMonth()}
            />
          </div>
        </details>

        <h2 className="text-lg font-semibold">{dict.rentHistory}</h2>
        <ul className="flex flex-col gap-2">
          {unit.charges.map((charge) => (
            <li
              key={charge.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-base font-semibold">{formatTaka(charge.amount, lang)}</p>
                <p className="text-sm text-gray-600">
                  {dict.effectiveFrom}: {formatMonth(charge.effectiveFrom, lang)}
                </p>
              </div>
              {unit.charges.length > 1 ? (
                <form action={removeRentCharge}>
                  <input type="hidden" name="id" value={charge.id} />
                  <input type="hidden" name="unitId" value={unit.id} />
                  <button type="submit" className={dangerClass}>
                    {dict.delete}
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">
          {dict.tenants} ({formatCount(unit.tenants.length, lang)})
        </h2>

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
          <details className="rounded-xl border border-dashed border-gray-300 bg-white">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
              <span>+ {dict.addTenant}</span>
              <span aria-hidden="true" className="text-gray-400">
                ▾
              </span>
            </summary>
            <div className="border-t border-gray-200 p-4">
              <TenantForm lang={lang} unitId={unit.id} today={todayISO()} />
            </div>
          </details>
        )}
      </section>

      <div className="flex flex-col gap-1">
        <form action={deleteUnit}>
          <input type="hidden" name="id" value={unit.id} />
          <input type="hidden" name="propertyId" value={property.id} />
          <button type="submit" disabled={blocked} className={dangerButtonClass}>
            {dict.delete}
          </button>
        </form>
        {blocked ? <p className={disabledNoteClass}>{dict.deleteBlockedByTenants}</p> : null}
      </div>
    </div>
  )
}
