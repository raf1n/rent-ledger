import { describe, expect, it } from 'vitest'
import { seedRefusalReason } from './db-safety'

describe('seedRefusalReason', () => {
  it('allows local file databases', () => {
    expect(seedRefusalReason('file:./local.db')).toBeNull()
    expect(seedRefusalReason(':memory:')).toBeNull()
  })

  it('refuses remote databases', () => {
    expect(seedRefusalReason('libsql://bhara-khata.turso.io')).not.toBeNull()
    expect(seedRefusalReason('https://example.com')).not.toBeNull()
  })
})
