import { migrate } from 'drizzle-orm/libsql/migrator'
import { createDb, type AppDb } from './client'

export async function makeTestDb(): Promise<AppDb> {
  const database = createDb(':memory:')
  await migrate(database, { migrationsFolder: 'db/migrations' })
  return database
}
