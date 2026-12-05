import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Breadcrumb } from '@/components/breadcrumb'
import { ErrorBanner } from '@/components/error-banner'
import { EditSection } from '@/components/edit-section'
import { dangerButtonClass, disabledNoteClass } from '@/components/form-styles'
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
  const blocked = property.units.length > 0

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb
        items={[{ label: dict.manage, href: '/manage' }, { label: property.name }]}
      />

      <div>
        <h1 className="text-2xl font-bold">{property.name}</h1>
        <p className="text-base text-gray-600">
          {property.type === 'building' ? dict.building : dict.tinShed}
          {property.address ? ` · ${property.address}` : ''}
        </p>
      </div>

      <ErrorBanner message={errorMessage(query.error, dict)} />

      <EditSection label={dict.editProperty}>
        <PropertyForm lang={lang} property={property} />
      </EditSection>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">
          {dict.unit} ({formatCount(property.units.length, lang)})
        </h2>

        {property.units.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-center">
            {dict.noUnits}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {property.units.map((unit) => {
              const vacant = !unit.tenants.some((tenant) => tenant.moveOutDate === null)
              return (
                <li key={unit.id}>
                  <Link
                    href={`/manage/units/${unit.id}`}
                    className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold">{unit.label}</p>
                      <p className="text-base text-gray-600">
                        {vacant
                          ? `${dict.vacant} · + ${dict.addTenant}`
                          : `${dict.tenantCount}: ${formatCount(unit.tenants.length, lang)}`}
                      </p>
                    </div>
                    <p className="text-base font-semibold">{formatTaka(unit.monthlyRent, lang)}</p>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        <details className="rounded-xl border border-dashed border-gray-300 bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
            <span>+ {dict.addUnit}</span>
            <span aria-hidden="true" className="text-gray-400">
              ▾
            </span>
          </summary>
          <div className="border-t border-gray-200 p-4">
            <UnitForm lang={lang} propertyId={property.id} />
          </div>
        </details>
      </section>

      <div className="flex flex-col gap-1">
        <form action={deleteProperty}>
          <input type="hidden" name="id" value={property.id} />
          <button type="submit" disabled={blocked} className={dangerButtonClass}>
            {dict.delete}
          </button>
        </form>
        {blocked ? <p className={disabledNoteClass}>{dict.deleteBlockedByRooms}</p> : null}
      </div>
    </div>
  )
}
