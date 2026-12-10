import { describe, expect, it } from 'vitest'
import { ehTier, mediaTier } from './tiers'

describe('mediaTier', () => {
  it('sem tiers não há média', () => {
    expect(mediaTier([])).toBeNull()
  })

  it('com uma tier é essa tier', () => {
    expect(mediaTier(['B'])).toBe('B')
  })

  it('duas tiers iguais dão a mesma', () => {
    expect(mediaTier(['A', 'A'])).toBe('A')
  })

  it('arredonda ao mais próximo', () => {
    expect(mediaTier(['S', 'B'])).toBe('A') // 5 e 3 -> 4
    expect(mediaTier(['D', 'C'])).toBe('C') // 1 e 2 -> 1,5 -> sobe
  })

  it('quando fica a meio sobe para a melhor', () => {
    expect(mediaTier(['S', 'A'])).toBe('S')
    expect(mediaTier(['C', 'B'])).toBe('B')
  })
})

describe('ehTier', () => {
  it('aceita só S, A, B, C e D', () => {
    expect(ehTier('S')).toBe(true)
    expect(ehTier('D')).toBe(true)
    expect(ehTier('E')).toBe(false)
    expect(ehTier('s')).toBe(false)
    expect(ehTier('')).toBe(false)
  })
})
