import { cookies } from 'next/headers'
import type { Lang } from './messages'

export async function getLang(): Promise<Lang> {
  const store = await cookies()
  return store.get('lang')?.value === 'en' ? 'en' : 'bn'
}
