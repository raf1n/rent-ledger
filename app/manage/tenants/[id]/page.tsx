import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ErrorBanner } from '@/components/error-banner'
import { EditSection } from '@/components/edit-section'
import { dangerClass } from '@/components/form-styles'
import { TenantForm } from '@/components/tenant-form'
import { getManageTree } from '@/db/queries'
import { todayISO } from '@/lib/dates'
import { formatDate, translate } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'
import { getLang } from '@/lib/i18n/server'
import { requireSession } from '@/lib/session'
import { deleteTenant, moveOutTenant } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function ManageTenantPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireSession()
  const [{ id }, query, lang] = await Promise.all([params, searchParams, getLang()])
  const tenantId = Number(id)
  if (!Number.isSafeInteger(tenantId)) notFound()

  const tree = await getManageTree()
  const found = tree
    .flatMap((property) =>
      property.units.flatMap((unit) =>
        unit.tenants.map((tenant) => ({ property, unit, tenant })),
      ),
    )
    .find((entry) => entry.tenant.id === tenantId)
  if (!found) notFound()

  const { property, unit, tenant } = found
  const dict = translate(lang)

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/manage/units/${unit.id}`} className="text-base text-gray-600 underline">
        {dict.back}
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{tenant.name}</h1>
        <p className="text-base text-gray-600">
          {unit.label} · {property.name}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-base">
          <div>
            <dt className="text-sm text-gray-500">{dict.phone}</dt>
            <dd className="font-semibold">{tenant.phone ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">{dict.moveInDate}</dt>
            <dd className="font-semibold">{formatDate(tenant.moveInDate, lang)}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500">{dict.moveOutDate}</dt>
            <dd className="font-semibold">
              {tenant.moveOutDate ? formatDate(tenant.moveOutDate, lang) : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <ErrorBanner message={errorMessage(query.error, dict)} />

      <EditSection label={dict.editTenant}>
        <TenantForm lang={lang} unitId={unit.id} today={todayISO()} tenant={tenant} />
      </EditSection>

      <div className="flex flex-col gap-3">
        {tenant.moveOutDate === null ? (
          <form action={moveOutTenant}>
            <input type="hidden" name="id" value={tenant.id} />
            <button type="submit" className="h-14 rounded-xl border border-gray-300 px-4 text-base font-semibold">
              {dict.markMovedOut}
            </button>
          </form>
        ) : null}

        {tenant.paymentCount === 0 ? (
          <form action={deleteTenant}>
            <input type="hidden" name="id" value={tenant.id} />
            <input type="hidden" name="unitId" value={unit.id} />
            <button type="submit" className={dangerClass}>
              {dict.delete}
            </button>
          </form>
        ) : (
          <p className="text-sm text-gray-500">{dict.deleteBlocked}</p>
        )}
      </div>
    </div>
  )
}
