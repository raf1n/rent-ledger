import { and, count, eq, isNull, ne } from 'drizzle-orm'
import type { AppDb } from './client'
import { payments, tenants, units } from './schema'

export async function hasActiveTenant(
  database: AppDb,
  unitId: number,
  ignoreTenantId?: number,
): Promise<boolean> {
  const filters = [eq(tenants.unitId, unitId), isNull(tenants.moveOutDate)]
  if (ignoreTenantId !== undefined) filters.push(ne(tenants.id, ignoreTenantId))

  const [row] = await database
    .select({ total: count() })
    .from(tenants)
    .where(and(...filters))

  return (row?.total ?? 0) > 0
}

export async function hasUnits(database: AppDb, propertyId: number): Promise<boolean> {
  const [row] = await database
    .select({ total: count() })
    .from(units)
    .where(eq(units.propertyId, propertyId))
  return (row?.total ?? 0) > 0
}

export async function hasTenants(database: AppDb, unitId: number): Promise<boolean> {
  const [row] = await database
    .select({ total: count() })
    .from(tenants)
    .where(eq(tenants.unitId, unitId))
  return (row?.total ?? 0) > 0
}

export async function hasPayments(database: AppDb, tenantId: number): Promise<boolean> {
  const [row] = await database
    .select({ total: count() })
    .from(payments)
    .where(eq(payments.tenantId, tenantId))
  return (row?.total ?? 0) > 0
}
