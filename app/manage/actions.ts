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
import { payments, properties, rentCharges, tenants, units } from '@/db/schema'
import { currentMonth, todayISO } from '@/lib/dates'
import { currentRent } from '@/lib/rent'
import { requireSession } from '@/lib/session'
import {
  paymentsOutsideTenancy,
  validateProperty,
  validateTenant,
  validateUnit,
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

  const [unit] = await db
    .insert(units)
    .values({ propertyId, label: result.value.label })
    .returning()
  await db.insert(rentCharges).values({
    unitId: unit!.id,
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

  const result = validateUnit({
    label: field(formData, 'label'),
    monthlyRent: field(formData, 'monthlyRent'),
  })
  if (!result.ok) return { errors: result.errors }

  const charges = await db
    .select({ amount: rentCharges.amount, effectiveFrom: rentCharges.effectiveFrom })
    .from(rentCharges)
    .where(eq(rentCharges.unitId, id))
  const current = currentRent(charges, currentMonth())

  if (result.value.monthlyRent !== current) {
    if (await hasEndedTenancyAtOrAfter(db, id, currentMonth())) {
      return { errors: { monthlyRent: 'rent_locked_month' } }
    }

    await db
      .insert(rentCharges)
      .values({ unitId: id, amount: result.value.monthlyRent, effectiveFrom: currentMonth() })
      .onConflictDoUpdate({
        target: [rentCharges.unitId, rentCharges.effectiveFrom],
        set: { amount: result.value.monthlyRent },
      })
  }

  await db.update(units).set({ label: result.value.label }).where(eq(units.id, id))
  revalidateAll()
  redirect(`/manage/units/${id}`)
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
