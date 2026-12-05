import { asc, eq } from 'drizzle-orm'
import { monthOf, todayISO } from '../lib/dates'
import { currentRent, rentForMonth, type RentCharge } from '../lib/rent'
import {
  buildTenantLedger,
  sortByOverdue,
  summariseLedger,
  type LedgerPayment,
  type LedgerRow,
  type LedgerSummary,
} from '../lib/rent-ledger'
import { db, type AppDb } from './client'
import { payments, properties, rentCharges, tenants, units } from './schema'

export interface TenantOption {
  id: number
  name: string
  unitLabel: string
  propertyName: string
  monthlyRent: number
  moveInDate: string
  moveOutDate: string | null
  oldestUnpaidMonth: string | null
}

export interface DashboardEntry {
  tenantId: number
  tenantName: string
  propertyName: string
  unitLabel: string
  monthlyRent: number
  moveOutDate: string | null
  summary: LedgerSummary
}

export interface OutstandingEntry extends DashboardEntry {
  monthsBehind: number
  totalDue: number
  oldestUnpaidMonth: string | null
}

export interface TenantLedgerView {
  tenantId: number
  tenantName: string
  phone: string | null
  propertyName: string
  unitLabel: string
  monthlyRent: number
  moveInDate: string
  moveOutDate: string | null
  rows: LedgerRow[]
  summary: LedgerSummary
}

export interface ManageTenant {
  id: number
  name: string
  phone: string | null
  moveInDate: string
  moveOutDate: string | null
  paymentCount: number
}

export interface ManageUnit {
  id: number
  label: string
  monthlyRent: number
  charges: { id: number; amount: number; effectiveFrom: string }[]
  tenants: ManageTenant[]
}

export interface ManageProperty {
  id: number
  name: string
  type: 'building' | 'tin_shed'
  address: string
  units: ManageUnit[]
}

interface TenantRow {
  tenantId: number
  tenantName: string
  phone: string | null
  moveInDate: string
  moveOutDate: string | null
  unitId: number
  unitLabel: string
  propertyId: number
  propertyName: string
}

export function makeQueries(database: AppDb = db, fixedToday?: string) {
  const today = () => fixedToday ?? todayISO()
  const todayMonth = () => monthOf(today())

  async function loadTenants(): Promise<TenantRow[]> {
    return database
      .select({
        tenantId: tenants.id,
        tenantName: tenants.name,
        phone: tenants.phone,
        moveInDate: tenants.moveInDate,
        moveOutDate: tenants.moveOutDate,
        unitId: units.id,
        unitLabel: units.label,
        propertyId: properties.id,
        propertyName: properties.name,
      })
      .from(tenants)
      .innerJoin(units, eq(tenants.unitId, units.id))
      .innerJoin(properties, eq(units.propertyId, properties.id))
      .orderBy(asc(tenants.name))
  }

  async function loadPayments(): Promise<Map<number, LedgerPayment[]>> {
    const rows = await database.select().from(payments)
    const grouped = new Map<number, LedgerPayment[]>()

    for (const row of rows) {
      const list = grouped.get(row.tenantId)
      const payment: LedgerPayment = {
        id: row.id,
        amount: row.amount,
        forMonth: row.forMonth,
        paidOn: row.paidOn,
        note: row.note,
      }
      if (list) list.push(payment)
      else grouped.set(row.tenantId, [payment])
    }

    return grouped
  }

  async function loadRentCharges(): Promise<Map<number, RentCharge[]>> {
    const rows = await database.select().from(rentCharges)
    const grouped = new Map<number, RentCharge[]>()

    for (const row of rows) {
      const charge: RentCharge = { amount: row.amount, effectiveFrom: row.effectiveFrom }
      const list = grouped.get(row.unitId)
      if (list) list.push(charge)
      else grouped.set(row.unitId, [charge])
    }

    return grouped
  }

  function ledgerFor(
    row: TenantRow,
    grouped: Map<number, LedgerPayment[]>,
    charges: Map<number, RentCharge[]>,
  ) {
    const rows = buildTenantLedger({
      rentCharges: charges.get(row.unitId) ?? [],
      moveInDate: row.moveInDate,
      moveOutDate: row.moveOutDate,
      payments: grouped.get(row.tenantId) ?? [],
      today: today(),
    })
    return { rows, summary: summariseLedger(rows, today()) }
  }

  async function getDashboard(): Promise<DashboardEntry[]> {
    const tenantRows = await loadTenants()
    const grouped = await loadPayments()
    const charges = await loadRentCharges()

    return tenantRows.map((row) => ({
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      propertyName: row.propertyName,
      unitLabel: row.unitLabel,
      monthlyRent: currentRent(charges.get(row.unitId) ?? [], todayMonth()),
      moveOutDate: row.moveOutDate,
      summary: ledgerFor(row, grouped, charges).summary,
    }))
  }

  async function getOutstanding(): Promise<OutstandingEntry[]> {
    const dashboard = await getDashboard()
    const withTotals = dashboard
      .map((entry) => ({
        ...entry,
        monthsBehind: entry.summary.monthsBehind,
        totalDue: entry.summary.totalDue,
        oldestUnpaidMonth: entry.summary.oldestUnpaidMonth,
      }))
      .filter((entry) => entry.totalDue > 0)

    return sortByOverdue(withTotals)
  }

  async function getTenantOptions(): Promise<TenantOption[]> {
    const tenantRows = await loadTenants()
    const grouped = await loadPayments()
    const charges = await loadRentCharges()

    return tenantRows
      .map((row) => ({ row, summary: ledgerFor(row, grouped, charges).summary }))
      .filter(({ row, summary }) => row.moveOutDate === null || summary.totalDue > 0)
      .map(({ row, summary }) => ({
        id: row.tenantId,
        name: row.tenantName,
        unitLabel: row.unitLabel,
        propertyName: row.propertyName,
        monthlyRent: rentForMonth(
          charges.get(row.unitId) ?? [],
          summary.oldestUnpaidMonth ?? todayMonth(),
        ),
        moveInDate: row.moveInDate,
        moveOutDate: row.moveOutDate,
        oldestUnpaidMonth: summary.oldestUnpaidMonth,
      }))
  }

  async function getTenantLedger(tenantId: number): Promise<TenantLedgerView | null> {
    const tenantRows = await loadTenants()
    const row = tenantRows.find((entry) => entry.tenantId === tenantId)
    if (!row) return null

    const grouped = await loadPayments()
    const charges = await loadRentCharges()
    const ledger = ledgerFor(row, grouped, charges)

    return {
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      phone: row.phone,
      propertyName: row.propertyName,
      unitLabel: row.unitLabel,
      monthlyRent:
        row.moveOutDate !== null
          ? rentForMonth(charges.get(row.unitId) ?? [], monthOf(row.moveOutDate))
          : currentRent(charges.get(row.unitId) ?? [], todayMonth()),
      moveInDate: row.moveInDate,
      moveOutDate: row.moveOutDate,
      rows: ledger.rows,
      summary: ledger.summary,
    }
  }

  async function getManageTree(): Promise<ManageProperty[]> {
    const propertyRows = await database.select().from(properties).orderBy(asc(properties.id))
    const unitRows = await database.select().from(units).orderBy(asc(units.id))
    const tenantRows = await database.select().from(tenants).orderBy(asc(tenants.id))
    const paymentRows = await database
      .select({ tenantId: payments.tenantId })
      .from(payments)
    const chargeRows = await database
      .select()
      .from(rentCharges)
      .orderBy(asc(rentCharges.effectiveFrom))

    const chargesByUnit = new Map<
      number,
      { id: number; amount: number; effectiveFrom: string }[]
    >()
    for (const charge of chargeRows) {
      const entry = { id: charge.id, amount: charge.amount, effectiveFrom: charge.effectiveFrom }
      const list = chargesByUnit.get(charge.unitId)
      if (list) list.push(entry)
      else chargesByUnit.set(charge.unitId, [entry])
    }

    const paymentsByTenant = new Map<number, number>()
    for (const payment of paymentRows) {
      paymentsByTenant.set(payment.tenantId, (paymentsByTenant.get(payment.tenantId) ?? 0) + 1)
    }

    const tenantsByUnit = new Map<number, ManageTenant[]>()
    for (const tenant of tenantRows) {
      const entry: ManageTenant = {
        id: tenant.id,
        name: tenant.name,
        phone: tenant.phone,
        moveInDate: tenant.moveInDate,
        moveOutDate: tenant.moveOutDate,
        paymentCount: paymentsByTenant.get(tenant.id) ?? 0,
      }
      const list = tenantsByUnit.get(tenant.unitId)
      if (list) list.push(entry)
      else tenantsByUnit.set(tenant.unitId, [entry])
    }

    const unitsByProperty = new Map<number, ManageUnit[]>()
    for (const unit of unitRows) {
      const entry: ManageUnit = {
        id: unit.id,
        label: unit.label,
        monthlyRent: currentRent(chargesByUnit.get(unit.id) ?? [], todayMonth()),
        charges: chargesByUnit.get(unit.id) ?? [],
        tenants: tenantsByUnit.get(unit.id) ?? [],
      }
      const list = unitsByProperty.get(unit.propertyId)
      if (list) list.push(entry)
      else unitsByProperty.set(unit.propertyId, [entry])
    }

    return propertyRows.map((property) => ({
      id: property.id,
      name: property.name,
      type: property.type,
      address: property.address,
      units: unitsByProperty.get(property.id) ?? [],
    }))
  }

  return { getDashboard, getOutstanding, getTenantOptions, getTenantLedger, getManageTree }
}

const queries = makeQueries()

export const getDashboard = () => queries.getDashboard()
export const getOutstanding = () => queries.getOutstanding()
export const getTenantOptions = () => queries.getTenantOptions()
export const getTenantLedger = (tenantId: number) => queries.getTenantLedger(tenantId)
export const getManageTree = () => queries.getManageTree()
