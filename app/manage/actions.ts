'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/client'
import {
  hasActiveTenant,
  hasEndedTenancyAtOrAfter,
  hasPayments,
  hasTenants,
  hasUnits,
} from '@/db/guards'
import {
  countRentCharges,
  createUnitWithCharge,
  deleteRentCharge,
  upsertRentCharge,
} from '@/db/rent-charges'
import { payments, properties, tenants, units } from '@/db/schema'
import { currentMonth, monthOf, todayISO } from '@/lib/dates'
import { requireSession } from '@/lib/session'
import {
  paymentsOutsideTenancy,
  validateProperty,
  validateRentChange,
  validateTenant,
  validateUnit,
  validateUnitLabel,
  type EntityErrors,
} from '@/lib/entity-validation'

export interface EntityFormState {
  errors: EntityErrors
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '')
}

function revalidateAll(): void {
  revalidatePath('/manage')
  revalidatePath('/')
  revalidatePath('/tenants')
  revalidatePath('/reports')
}

export async function createProperty(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const result = validateProperty({
    name: field(formData, 'name'),
    type: field(formData, 'type'),
    address: field(formData, 'address'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.insert(properties).values(result.value)
  revalidateAll()
  redirect('/manage')
}

export async function updateProperty(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return { errors: { id: 'name_required' } }

  const result = validateProperty({
    name: field(formData, 'name'),
    type: field(formData, 'type'),
    address: field(formData, 'address'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.update(properties).set(result.value).where(eq(properties.id, id))
  revalidateAll()
  redirect(`/manage/properties/${id}`)
}

export async function createUnit(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const propertyId = Number(formData.get('propertyId'))
  if (!Number.isSafeInteger(propertyId) || propertyId <= 0) {
    return { errors: { propertyId: 'type_invalid' } }
  }

  const result = validateUnit({
    label: field(formData, 'label'),
    monthlyRent: field(formData, 'monthlyRent'),
  })
  if (!result.ok) return { errors: result.errors }

  await createUnitWithCharge(db, {
    propertyId,
    label: result.value.label,
    amount: result.value.monthlyRent,
    effectiveFrom: currentMonth(),
  })
  revalidateAll()
  redirect(`/manage/properties/${propertyId}`)
}

export async function updateUnit(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return { errors: { id: 'type_invalid' } }

  const result = validateUnitLabel({ label: field(formData, 'label') })
  if (!result.ok) return { errors: result.errors }

  await db.update(units).set({ label: result.value.label }).where(eq(units.id, id))
  revalidateAll()
  redirect(`/manage/units/${id}`)
}

export async function changeRent(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(unitId) || unitId <= 0) return { errors: { unitId: 'type_invalid' } }

  const tenantRows = await db
    .select({ moveInDate: tenants.moveInDate })
    .from(tenants)
    .where(eq(tenants.unitId, unitId))
  const earliestMonth =
    tenantRows.length > 0 ? tenantRows.map((row) => monthOf(row.moveInDate)).sort()[0]! : null

  const result = validateRentChange(
    { amount: field(formData, 'amount'), effectiveFrom: field(formData, 'effectiveMonth') },
    earliestMonth,
  )
  if (!result.ok) return { errors: result.errors }

  if (await hasEndedTenancyAtOrAfter(db, unitId, result.value.effectiveFrom)) {
    return { errors: { effectiveFrom: 'rent_locked_month' } }
  }

  await upsertRentCharge(db, {
    unitId,
    amount: result.value.amount,
    effectiveFrom: result.value.effectiveFrom,
  })
  revalidateAll()
  redirect(`/manage/units/${unitId}`)
}

export async function removeRentCharge(formData: FormData): Promise<void> {
  await requireSession()
  const id = Number(formData.get('id'))
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(unitId) || unitId <= 0) {
    return
  }

  if ((await countRentCharges(db, unitId)) <= 1) {
    redirect(`/manage/units/${unitId}?error=last_charge`)
  }

  await deleteRentCharge(db, id)
  revalidateAll()
  redirect(`/manage/units/${unitId}`)
}

export async function createTenant(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(unitId) || unitId <= 0) return { errors: { unitId: 'type_invalid' } }

  if (await hasActiveTenant(db, unitId)) return { errors: { _form: 'unit_occupied' } }

  const result = validateTenant({
    name: field(formData, 'name'),
    phone: field(formData, 'phone'),
    moveInDate: field(formData, 'moveInDate'),
    moveOutDate: field(formData, 'moveOutDate'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.insert(tenants).values({ ...result.value, unitId })
  revalidateAll()
  redirect(`/manage/units/${unitId}`)
}

export async function updateTenant(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  await requireSession()
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return { errors: { id: 'name_required' } }

  const result = validateTenant({
    name: field(formData, 'name'),
    phone: field(formData, 'phone'),
    moveInDate: field(formData, 'moveInDate'),
    moveOutDate: field(formData, 'moveOutDate'),
  })
  if (!result.ok) return { errors: result.errors }

  const existingPayments = await db
    .select({ forMonth: payments.forMonth })
    .from(payments)
    .where(eq(payments.tenantId, id))

  if (
    paymentsOutsideTenancy(existingPayments, result.value.moveInDate, result.value.moveOutDate)
      .length > 0
  ) {
    return { errors: { moveOutDate: 'payments_outside_tenancy' } }
  }

  if (result.value.moveOutDate === null) {
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, id),
      columns: { unitId: true },
    })
    if (tenant && (await hasActiveTenant(db, tenant.unitId, id))) {
      return { errors: { _form: 'unit_occupied' } }
    }
  }

  await db.update(tenants).set(result.value).where(eq(tenants.id, id))
  revalidateAll()
  redirect(`/manage/tenants/${id}`)
}

export async function moveOutTenant(formData: FormData): Promise<void> {
  await requireSession()
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  await db.update(tenants).set({ moveOutDate: todayISO() }).where(eq(tenants.id, id))
  revalidateAll()
  redirect(`/manage/tenants/${id}`)
}

export async function deleteProperty(formData: FormData): Promise<void> {
  await requireSession()
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  if (await hasUnits(db, id)) redirect('/manage?error=has_children')

  await db.delete(properties).where(eq(properties.id, id))
  revalidateAll()
  redirect('/manage')
}

export async function deleteUnit(formData: FormData): Promise<void> {
  await requireSession()
  const id = Number(formData.get('id'))
  const propertyId = Number(formData.get('propertyId'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  const back = Number.isSafeInteger(propertyId) && propertyId > 0 ? propertyId : null
  if (await hasTenants(db, id)) {
    redirect(back ? `/manage/properties/${back}?error=has_children` : '/manage?error=has_children')
  }

  await db.delete(units).where(eq(units.id, id))
  revalidateAll()
  redirect(back ? `/manage/properties/${back}` : '/manage')
}

export async function deleteTenant(formData: FormData): Promise<void> {
  await requireSession()
  const id = Number(formData.get('id'))
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  const back = Number.isSafeInteger(unitId) && unitId > 0 ? `/manage/units/${unitId}` : '/manage'
  if (await hasPayments(db, id)) redirect(`${back}?error=has_children`)

  await db.delete(tenants).where(eq(tenants.id, id))
  revalidateAll()
  redirect(back)
}
