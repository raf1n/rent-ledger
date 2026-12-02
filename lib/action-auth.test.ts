import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const MUTATING_ACTIONS = ['app/pay/actions.ts', 'app/manage/actions.ts', 'app/tenants/[id]/actions.ts']

describe('server action authorization', () => {
  it.each(MUTATING_ACTIONS)('%s checks the session before mutating', (file) => {
    const source = readFileSync(file, 'utf8')
    expect(source).toContain('await requireSession()')
  })
})
