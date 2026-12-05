import { beforeEach, describe, expect, it } from 'vitest'
import type { AppDb } from './client'
import { makeQueries } from './queries'
import { payments, properties, rentCharges, tenants, units } from './schema'
import { makeTestDb } from './testing'

interface Fixture {
  rahimaId: number
  karimId: number
  upstairsId: number
  downstairsId: number
}

async function seed(db: AppDb): Promise<Fixture> {
  const [building] = await db
    .insert(properties)
    .values({ name: 'Main Building', type: 'building', address: '' })
    .returning()

  const [upstairs] = await db
    .insert(units)
    .values({ propertyId: building!.id, label: '২য় তলা' })
    .returning()

  const [downstairs] = await db
    .insert(units)
    .values({ propertyId: building!.id, label: 'নিচ তলা' })
    .returning()

  await db.insert(rentCharges).values({ unitId: upstairs!.id, amount: 10000, effectiveFrom: '2026-01' })
  await db
    .insert(rentCharges)
    .values({ unitId: downstairs!.id, amount: 8000, effectiveFrom: '2026-01' })

  const [rahima] = await db
    .insert(tenants)
    .values({
      unitId: upstairs!.id,
      name: 'Rahima',
      phone: null,
      moveInDate: '2026-10-01',
      moveOutDate: null,
    })
    .returning()

  const [karim] = await db
    .insert(tenants)
    .values({
      unitId: downstairs!.id,
      name: 'Karim',
      phone: null,
      moveInDate: '2026-10-01',
      moveOutDate: '2026-11-20',
    })
    .returning()

  const [fatima] = await db
    .insert(tenants)
    .values({
      unitId: upstairs!.id,
      name: 'Fatima',
      phone: null,
      moveInDate: '2026-10-01',
      moveOutDate: '2026-10-31',
    })
    .returning()

  await db.insert(payments).values({
    tenantId: fatima!.id,
    amount: 10000,
    forMonth: '2026-10',
    paidOn: '2026-10-05',
    note: null,
  })

  return {
    rahimaId: rahima!.id,
    karimId: karim!.id,
    upstairsId: upstairs!.id,
    downstairsId: downstairs!.id,
  }
}

describe('queries', () => {
  let db: AppDb
  let ids: Fixture

  beforeEach(async () => {
    db = await makeTestDb()
    ids = await seed(db)
  })

  it('returns a dashboard entry per tenant with the ledger summary', async () => {
    const entries = await makeQueries(db, '2026-12-02').getDashboard()
    expect(entries.map((entry) => entry.tenantName).sort()).toEqual(['Fatima', 'Karim', 'Rahima'])
    expect(entries.find((entry) => entry.tenantName === 'Rahima')!.summary.state).toBe('behind')
  })

  it('sorts outstanding entries most-overdue first and keeps moved-out arrears', async () => {
    const outstanding = await makeQueries(db, '2026-12-02').getOutstanding()
    expect(outstanding[0]!.tenantName).toBe('Rahima')
    expect(outstanding.some((entry) => entry.tenantName === 'Karim' && entry.totalDue > 0)).toBe(
      true,
    )
  })

  it('offers moved-out tenants who still owe, but not settled ones', async () => {
    const options = await makeQueries(db, '2026-12-02').getTenantOptions()
    expect(options.find((option) => option.name === 'Rahima')!.oldestUnpaidMonth).toBe('2026-10')
    expect(options.some((option) => option.name === 'Karim')).toBe(true)
    expect(options.some((option) => option.name === 'Fatima')).toBe(false)
  })

  it('builds the full month ledger and returns null for an unknown id', async () => {
    const queries = makeQueries(db, '2026-12-02')
    const view = await queries.getTenantLedger(ids.rahimaId)
    expect(view!.rows.map((row) => row.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(await queries.getTenantLedger(9999)).toBeNull()
  })

  it('reflects stored payments in the ledger', async () => {
    await db.insert(payments).values({
      tenantId: ids.rahimaId,
      amount: 10000,
      forMonth: '2026-10',
      paidOn: '2026-10-05',
      note: null,
    })
    const view = await makeQueries(db, '2026-12-02').getTenantLedger(ids.rahimaId)
    expect(view!.rows[0]).toMatchObject({
      month: '2026-10',
      paid: 10000,
      balance: 0,
      status: 'paid',
    })
  })

  it('bills each month at the rent in effect after a change', async () => {
    await db
      .insert(rentCharges)
      .values({ unitId: ids.upstairsId, amount: 12000, effectiveFrom: '2026-11' })
    const view = await makeQueries(db, '2026-12-02').getTenantLedger(ids.rahimaId)
    expect(view!.rows.map((row) => row.expected)).toEqual([10000, 12000, 12000])
    expect(view!.monthlyRent).toBe(12000)
  })

  it('shows a moved-out tenant the rent from their final month', async () => {
    await db
      .insert(rentCharges)
      .values({ unitId: ids.downstairsId, amount: 9000, effectiveFrom: '2026-12' })
    const view = await makeQueries(db, '2026-12-02').getTenantLedger(ids.karimId)
    expect(view!.monthlyRent).toBe(8000)
  })

  it('keeps moved-out tenants in the tenant ledger', async () => {
    const view = await makeQueries(db, '2026-12-02').getTenantLedger(ids.karimId)
    expect(view!.moveOutDate).toBe('2026-11-20')
    expect(view!.rows.map((row) => row.month)).toEqual(['2026-10', '2026-11'])
  })

  it('builds the manage tree with properties, units and tenants', async () => {
    const tree = await makeQueries(db, '2026-12-02').getManageTree()
    expect(tree).toHaveLength(1)
    expect(tree[0]!.units.map((unit) => unit.label)).toEqual(['২য় তলা', 'নিচ তলা'])
    expect(tree[0]!.units[0]!.tenants[0]!.name).toBe('Rahima')
    expect(tree[0]!.units[0]!.monthlyRent).toBe(10000)
    expect(tree[0]!.units[0]!.charges[0]).toMatchObject({ amount: 10000, effectiveFrom: '2026-01' })
  })
})
