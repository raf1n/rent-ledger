import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AppDb } from './client'
import {
  countRentCharges,
  createUnitWithCharge,
  deleteRentCharge,
  upsertRentCharge,
} from './rent-charges'
import { properties, rentCharges } from './schema'
import { makeTestDb } from './testing'

describe('rent charge writes', () => {
  let db: AppDb
  let propertyId: number

  beforeEach(async () => {
    db = await makeTestDb()
    const [property] = await db
      .insert(properties)
      .values({ name: 'ভবন', type: 'building', address: '' })
      .returning()
    propertyId = property!.id
  })

  it('creates a unit with exactly one rent charge', async () => {
    const unitId = await createUnitWithCharge(db, {
      propertyId,
      label: '১',
      amount: 9000,
      effectiveFrom: '2026-12',
    })

    const rows = await db.select().from(rentCharges).where(eq(rentCharges.unitId, unitId))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ amount: 9000, effectiveFrom: '2026-12' })
  })

  it('updates an existing charge at the same month instead of duplicating it', async () => {
    const unitId = await createUnitWithCharge(db, {
      propertyId,
      label: '১',
      amount: 9000,
      effectiveFrom: '2026-12',
    })

    await upsertRentCharge(db, { unitId, amount: 11000, effectiveFrom: '2026-12' })

    const rows = await db.select().from(rentCharges).where(eq(rentCharges.unitId, unitId))
    expect(rows).toHaveLength(1)
    expect(rows[0]!.amount).toBe(11000)
  })

  it('counts and deletes charges', async () => {
    const unitId = await createUnitWithCharge(db, {
      propertyId,
      label: '১',
      amount: 9000,
      effectiveFrom: '2026-12',
    })
    await upsertRentCharge(db, { unitId, amount: 9500, effectiveFrom: '2027-01' })
    expect(await countRentCharges(db, unitId)).toBe(2)

    const rows = await db.select().from(rentCharges).where(eq(rentCharges.unitId, unitId))
    await deleteRentCharge(db, rows[0]!.id)
    expect(await countRentCharges(db, unitId)).toBe(1)
  })
})
