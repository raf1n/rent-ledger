import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from './schema'

export function createDb(url: string, authToken?: string) {
  const client = createClient({ url, authToken })
  return drizzle(client, { schema })
}

export type AppDb = ReturnType<typeof createDb>

export const db = createDb(
  process.env.TURSO_DATABASE_URL ?? 'file:./local.db',
  process.env.TURSO_AUTH_TOKEN,
)
