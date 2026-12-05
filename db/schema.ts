import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const properties = sqliteTable('properties', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['building', 'tin_shed'] }).notNull(),
  address: text('address').notNull().default(''),
})

export const units = sqliteTable('units', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  propertyId: integer('property_id')
    .notNull()
    .references(() => properties.id, { onDelete: 'restrict' }),
  label: text('label').notNull(),
  monthlyRent: integer('monthly_rent').notNull(),
})

export const rentCharges = sqliteTable(
  'rent_charges',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    unitId: integer('unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    effectiveFrom: text('effective_from').notNull(),
  },
  (table) => [uniqueIndex('rent_charges_unit_effective_idx').on(table.unitId, table.effectiveFrom)],
)

export const tenants = sqliteTable('tenants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  unitId: integer('unit_id')
    .notNull()
    .references(() => units.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  phone: text('phone'),
  moveInDate: text('move_in_date').notNull(),
  moveOutDate: text('move_out_date'),
})

export const payments = sqliteTable(
  'payments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tenantId: integer('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'restrict' }),
    amount: integer('amount').notNull(),
    forMonth: text('for_month').notNull(),
    paidOn: text('paid_on').notNull(),
    note: text('note'),
  },
  (table) => [index('payments_tenant_month_idx').on(table.tenantId, table.forMonth)],
)

export type Property = typeof properties.$inferSelect
export type Unit = typeof units.$inferSelect
export type Tenant = typeof tenants.$inferSelect
export type Payment = typeof payments.$inferSelect
export type RentChargeRow = typeof rentCharges.$inferSelect
