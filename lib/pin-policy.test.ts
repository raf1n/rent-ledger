import { describe, expect, it } from 'vitest'
import { isWeakPin } from './pin-policy'

describe('isWeakPin', () => {
  it('flags a short configured PIN', () => {
    expect(isWeakPin('1097')).toBe(true)
    expect(isWeakPin('1234567')).toBe(true)
  })

  it('accepts eight characters or more', () => {
    expect(isWeakPin('12345678')).toBe(false)
    expect(isWeakPin('correct horse battery staple')).toBe(false)
  })

  it('does not flag an unset PIN', () => {
    expect(isWeakPin('')).toBe(false)
  })
})
