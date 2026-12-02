'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

export async function setLang(lang: string): Promise<void> {
  const store = await cookies()
  store.set('lang', lang === 'en' ? 'en' : 'bn', {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath('/', 'layout')
}
