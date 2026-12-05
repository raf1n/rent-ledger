import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AppDb } from './client'
import {
  hasActiveTenant,
  hasEndedTenancyAtOrAfter,
  hasPayments,
  hasTenants,
  hasUnits,
} from './guards'
import { payments, properties, tenants, units } from './schema'
import { makeTestDb } from './testing'

describe('guards', () => {
  let db: AppDb
  let unitId: number
  let propertyId: number
  let activeTenantId: number

  beforeEach(async () => {
    db = await makeTestDb()
    const [property] = await db
      .insert(properties)
      .values({ name: 'ভবন', type: 'building', address: '' })
      .returning()
    const [unit] = await db
      .insert(units)
      .values({ propertyId: property!.id, label: '১', monthlyRent: 7500 })
      .returning()
    const [tenant] = await db
      .insert(tenants)
      .values({
        unitId: unit!.id,
        name: 'রহিমা',
        phone: null,
        moveInDate: '2026-10-01',
        moveOutDate: null,
      })
      .returning()

    propertyId = property!.id
    unitId = unit!.id
    activeTenantId = tenant!.id
  })

  it('finds an active tenant in a unit', async () => {
    expect(await hasActiveTenant(db, unitId)).toBe(true)
  })

  it('ignores the tenant being edited', async () => {
    expect(await hasActiveTenant(db, unitId, activeTenantId)).toBe(false)
  })

  it('detects an ended tenancy covering the effective month', async () => {
    await db
      .update(tenants)
      .set({ moveOutDate: '2026-11-20' })
      .where(eq(tenants.id, activeTenantId))
    expect(await hasEndedTenancyAtOrAfter(db, unitId, '2026-11')).toBe(true)
    expect(await hasEndedTenancyAtOrAfter(db, unitId, '2026-10')).toBe(true)
    expect(await hasEndedTenancyAtOrAfter(db, unitId, '2026-12')).toBe(false)
  })

  it('allows a unit whose only tenant moved out', async () => {
    await db
      .update(tenants)
      .set({ moveOutDate: '2026-11-30' })
      .where(eq(tenants.id, activeTenantId))
    expect(await hasActiveTenant(db, unitId)).toBe(false)
  })

  it('detects children that block deletion', async () => {
    expect(await hasUnits(db, propertyId)).toBe(true)
    expect(await hasTenants(db, unitId)).toBe(true)
    await db.insert(payments).values({
      tenantId: activeTenantId,
      amount: 7500,
      forMonth: '2026-10',
      paidOn: '2026-10-05',
      note: null,
    })
    expect(await hasPayments(db, activeTenantId)).toBe(true)
  })
})
