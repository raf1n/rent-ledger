import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AUTH_COOKIE, verifySession } from './auth'

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies()
  return verifySession(store.get(AUTH_COOKIE)?.value, process.env.APP_PIN ?? '')
}

export async function requireSession(): Promise<void> {
  if (!(await isAuthenticated())) redirect('/login')
}
