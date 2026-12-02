import { describe, expect, it } from 'vitest'
import { signSession, verifySession } from './auth'

const secret = 'correct horse battery staple'
const future = Date.now() + 60_000

describe('session signing', () => {
  it('accepts a token it signed', async () => {
    expect(await verifySession(await signSession(future, secret), secret)).toBe(true)
  })

  it('rejects a tampered expiry', async () => {
    const token = await signSession(future, secret)
    const signature = token.split('.')[1]
    expect(await verifySession(`${future + 1}.${signature}`, secret)).toBe(false)
  })

  it('rejects a different secret', async () => {
    expect(await verifySession(await signSession(future, secret), 'wrong')).toBe(false)
  })

  it('rejects an expired token', async () => {
    expect(await verifySession(await signSession(Date.now() - 1, secret), secret)).toBe(false)
  })

  it('rejects garbage and empty values', async () => {
    expect(await verifySession('authed=1', secret)).toBe(false)
    expect(await verifySession(undefined, secret)).toBe(false)
    expect(await verifySession(await signSession(future, ''), '')).toBe(false)
  })
})
