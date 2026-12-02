'use server'

import { count, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/db/client'
import { payments, properties, tenants, units } from '@/db/schema'
import { todayISO } from '@/lib/dates'
import {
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

async function hasUnits(propertyId: number): Promise<boolean> {
  const [row] = await db.select({ total: count() }).from(units).where(eq(units.propertyId, propertyId))
  return (row?.total ?? 0) > 0
}

async function hasTenants(unitId: number): Promise<boolean> {
  const [row] = await db.select({ total: count() }).from(tenants).where(eq(tenants.unitId, unitId))
  return (row?.total ?? 0) > 0
}

async function hasPayments(tenantId: number): Promise<boolean> {
  const [row] = await db
    .select({ total: count() })
    .from(payments)
    .where(eq(payments.tenantId, tenantId))
  return (row?.total ?? 0) > 0
}

export async function createProperty(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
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
  const propertyId = Number(formData.get('propertyId'))
  if (!Number.isSafeInteger(propertyId) || propertyId <= 0) {
    return { errors: { propertyId: 'type_invalid' } }
  }

  const result = validateUnit({
    label: field(formData, 'label'),
    monthlyRent: field(formData, 'monthlyRent'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.insert(units).values({ ...result.value, propertyId })
  revalidateAll()
  redirect(`/manage/properties/${propertyId}`)
}

export async function updateUnit(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return { errors: { id: 'type_invalid' } }

  const result = validateUnit({
    label: field(formData, 'label'),
    monthlyRent: field(formData, 'monthlyRent'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.update(units).set(result.value).where(eq(units.id, id))
  revalidateAll()
  redirect(`/manage/units/${id}`)
}

export async function createTenant(
  _previous: EntityFormState,
  formData: FormData,
): Promise<EntityFormState> {
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(unitId) || unitId <= 0) return { errors: { unitId: 'type_invalid' } }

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
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return { errors: { id: 'name_required' } }

  const result = validateTenant({
    name: field(formData, 'name'),
    phone: field(formData, 'phone'),
    moveInDate: field(formData, 'moveInDate'),
    moveOutDate: field(formData, 'moveOutDate'),
  })
  if (!result.ok) return { errors: result.errors }

  await db.update(tenants).set(result.value).where(eq(tenants.id, id))
  revalidateAll()
  redirect(`/manage/tenants/${id}`)
}

export async function moveOutTenant(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  await db.update(tenants).set({ moveOutDate: todayISO() }).where(eq(tenants.id, id))
  revalidateAll()
  redirect(`/manage/tenants/${id}`)
}

export async function deleteProperty(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  if (await hasUnits(id)) redirect('/manage?error=has_children')

  await db.delete(properties).where(eq(properties.id, id))
  revalidateAll()
  redirect('/manage')
}

export async function deleteUnit(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  const propertyId = Number(formData.get('propertyId'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  const back = Number.isSafeInteger(propertyId) && propertyId > 0 ? propertyId : null
  if (await hasTenants(id)) {
    redirect(back ? `/manage/properties/${back}?error=has_children` : '/manage?error=has_children')
  }

  await db.delete(units).where(eq(units.id, id))
  revalidateAll()
  redirect(back ? `/manage/properties/${back}` : '/manage')
}

export async function deleteTenant(formData: FormData): Promise<void> {
  const id = Number(formData.get('id'))
  const unitId = Number(formData.get('unitId'))
  if (!Number.isSafeInteger(id) || id <= 0) return

  const back = Number.isSafeInteger(unitId) && unitId > 0 ? `/manage/units/${unitId}` : '/manage'
  if (await hasPayments(id)) redirect(`${back}?error=has_children`)

  await db.delete(tenants).where(eq(tenants.id, id))
  revalidateAll()
  redirect(back)
}
