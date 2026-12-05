import { count, eq } from 'drizzle-orm'
import type { AppDb } from './client'
import { rentCharges, units } from './schema'

export interface NewUnitWithCharge {
  propertyId: number
  label: string
  amount: number
  effectiveFrom: string
}

export async function createUnitWithCharge(
  database: AppDb,
  input: NewUnitWithCharge,
): Promise<number> {
  return database.transaction(async (tx) => {
    const [unit] = await tx
      .insert(units)
      .values({ propertyId: input.propertyId, label: input.label })
      .returning()

    await tx.insert(rentCharges).values({
      unitId: unit!.id,
      amount: input.amount,
      effectiveFrom: input.effectiveFrom,
    })

    return unit!.id
  })
}

export async function countRentCharges(database: AppDb, unitId: number): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(rentCharges)
    .where(eq(rentCharges.unitId, unitId))
  return row?.total ?? 0
}

export async function deleteRentCharge(database: AppDb, id: number): Promise<void> {
  await database.delete(rentCharges).where(eq(rentCharges.id, id))
}

export async function upsertRentCharge(
  database: AppDb,
  input: { unitId: number; amount: number; effectiveFrom: string },
): Promise<void> {
  await database
    .insert(rentCharges)
    .values(input)
    .onConflictDoUpdate({
      target: [rentCharges.unitId, rentCharges.effectiveFrom],
      set: { amount: input.amount },
    })
}
