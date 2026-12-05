import { currentMonth } from '../lib/dates'
import { seedRefusalReason } from '../lib/db-safety'
import { db } from './client'
import { payments, properties, rentCharges, tenants, units } from './schema'

const UNITS = [
  { property: 'টিন শেড', type: 'tin_shed' as const, label: '১', rent: 5500 },
  { property: 'টিন শেড', type: 'tin_shed' as const, label: '২', rent: 6700 },
  { property: 'টিন শেড', type: 'tin_shed' as const, label: '৩', rent: 5000 },
  { property: 'টিন শেড', type: 'tin_shed' as const, label: '৪', rent: 5800 },
  { property: 'ভবন', type: 'building' as const, label: '১', rent: 7500 },
  { property: 'ভবন', type: 'building' as const, label: '২', rent: 8500 },
  { property: 'ভবন', type: 'building' as const, label: '৫', rent: 8500 },
]

async function seed(): Promise<void> {
  const databaseUrl = process.env.TURSO_DATABASE_URL ?? 'file:./local.db'
  const refusal = seedRefusalReason(databaseUrl)
  if (refusal && !process.argv.includes('--force')) {
    console.error(refusal)
    process.exit(1)
  }

  await db.delete(payments)
  await db.delete(tenants)
  await db.delete(units)
  await db.delete(properties)

  const propertyIds = new Map<string, number>()
  const moveInDate = `${currentMonth()}-01`

  for (const entry of UNITS) {
    let propertyId = propertyIds.get(entry.property)
    if (propertyId === undefined) {
      const [created] = await db
        .insert(properties)
        .values({ name: entry.property, type: entry.type, address: '' })
        .returning()
      propertyId = created!.id
      propertyIds.set(entry.property, propertyId)
    }

    const [unit] = await db
      .insert(units)
      .values({
        propertyId,
        label: entry.label,
        monthlyRent: entry.rent,
      })
      .returning()

    await db.insert(rentCharges).values({
      unitId: unit!.id,
      amount: entry.rent,
      effectiveFrom: currentMonth(),
    })

    await db.insert(tenants).values({
      unitId: unit!.id,
      name: `${entry.property} ${entry.label}`,
      phone: null,
      moveInDate,
      moveOutDate: null,
    })
  }

  console.log('ঘর ও ভাড়াটিয়া তৈরি হয়েছে (প্রতি ঘরে একজন):')
  for (const entry of UNITS) {
    console.log(`- ${entry.property} ${entry.label}: ${entry.rent} টাকা`)
  }
  console.log('ভাড়াটিয়ার আসল নাম, ফোন ও ওঠার তারিখ "ব্যবস্থাপনা" থেকে ঠিক করে নিন।')
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
