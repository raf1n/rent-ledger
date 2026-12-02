import { addMonths, currentMonth } from '../lib/dates'
import { db } from './client'
import { payments, properties, tenants, units } from './schema'

async function seed(): Promise<void> {
  const m0 = currentMonth()
  const m1 = addMonths(m0, -1)
  const m2 = addMonths(m0, -2)
  const m3 = addMonths(m0, -3)

  await db.delete(payments)
  await db.delete(tenants)
  await db.delete(units)
  await db.delete(properties)

  const [mainBuilding] = await db
    .insert(properties)
    .values({ name: 'মূল ভবন', type: 'building', address: 'বাজার রোড' })
    .returning()
  const [tinShed] = await db
    .insert(properties)
    .values({ name: 'টিন শেড ১', type: 'tin_shed', address: 'বাড়ির পাশে' })
    .returning()

  const [upstairs] = await db
    .insert(units)
    .values({ propertyId: mainBuilding!.id, label: 'দোতলা', monthlyRent: 12000 })
    .returning()
  const [downstairs] = await db
    .insert(units)
    .values({ propertyId: mainBuilding!.id, label: 'নিচতলা', monthlyRent: 9000 })
    .returning()
  const [roomA] = await db
    .insert(units)
    .values({ propertyId: tinShed!.id, label: 'রুম এ', monthlyRent: 6000 })
    .returning()
  const [roomB] = await db
    .insert(units)
    .values({ propertyId: tinShed!.id, label: 'রুম বি', monthlyRent: 6000 })
    .returning()

  const [rahima] = await db
    .insert(tenants)
    .values({
      unitId: upstairs!.id,
      name: 'রহিমা বেগম',
      phone: '01711000001',
      moveInDate: `${m3}-01`,
      moveOutDate: null,
    })
    .returning()
  const [karim] = await db
    .insert(tenants)
    .values({
      unitId: downstairs!.id,
      name: 'করিম মিয়া',
      phone: '01711000002',
      moveInDate: `${m3}-01`,
      moveOutDate: null,
    })
    .returning()
  const [salma] = await db
    .insert(tenants)
    .values({
      unitId: roomA!.id,
      name: 'সালমা খাতুন',
      phone: '01711000003',
      moveInDate: `${m3}-01`,
      moveOutDate: null,
    })
    .returning()
  const [jasim] = await db
    .insert(tenants)
    .values({
      unitId: roomB!.id,
      name: 'জসিম উদ্দিন',
      phone: null,
      moveInDate: `${m2}-01`,
      moveOutDate: `${m1}-15`,
    })
    .returning()

  await db.insert(payments).values([
    { tenantId: rahima!.id, amount: 12000, forMonth: m3, paidOn: `${m3}-03`, note: null },
    { tenantId: rahima!.id, amount: 12000, forMonth: m2, paidOn: `${m2}-03`, note: null },
    { tenantId: rahima!.id, amount: 12000, forMonth: m1, paidOn: `${m1}-03`, note: null },
    { tenantId: rahima!.id, amount: 12000, forMonth: m0, paidOn: `${m0}-02`, note: null },

    { tenantId: karim!.id, amount: 9000, forMonth: m3, paidOn: `${m3}-05`, note: null },
    { tenantId: karim!.id, amount: 9000, forMonth: m2, paidOn: `${m2}-05`, note: null },
    { tenantId: karim!.id, amount: 4500, forMonth: m1, paidOn: `${m0}-01`, note: 'বাকি অর্ধেক পরে' },

    { tenantId: salma!.id, amount: 6000, forMonth: m3, paidOn: `${m2}-10`, note: 'দেরিতে দিয়েছেন' },
    { tenantId: salma!.id, amount: 6000, forMonth: m2, paidOn: `${m2}-12`, note: null },
    { tenantId: salma!.id, amount: 6000, forMonth: m1, paidOn: `${m1}-04`, note: null },

    { tenantId: jasim!.id, amount: 6000, forMonth: m2, paidOn: `${m2}-06`, note: null },
  ])

  console.log('ডেমো ডেটা তৈরি হয়েছে:')
  console.log(`- রহিমা বেগম (দোতলা): ${m3} থেকে ${m0} পর্যন্ত সব শোধ — সবুজ`)
  console.log(`- করিম মিয়া (নিচতলা): ${m1} মাসের অর্ধেক বাকি — লাল`)
  console.log(`- সালমা খাতুন (রুম এ): ${m0} মাস বাকি, ${m3} মাসের ভাড়া দেরিতে — হলুদ`)
  console.log(`- জসিম উদ্দিন (রুম বি): চলে গেছেন, ${m1} মাসের বাকি — রিপোর্টে থাকবেন`)
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
