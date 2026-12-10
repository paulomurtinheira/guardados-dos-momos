import { describe, expect, it } from 'vitest'
import { dimensoesReduzidas } from './foto'

describe('dimensoesReduzidas', () => {
  it('uma foto de telemóvel é reduzida mantendo a proporção', () => {
    expect(dimensoesReduzidas(4032, 3024)).toEqual({ largura: 1280, altura: 960 })
  })

  it('fotos na vertical também', () => {
    expect(dimensoesReduzidas(3024, 4032)).toEqual({ largura: 960, altura: 1280 })
  })

  it('fotos que já são pequenas ficam como estão', () => {
    expect(dimensoesReduzidas(800, 600)).toEqual({ largura: 800, altura: 600 })
    expect(dimensoesReduzidas(1280, 1280)).toEqual({ largura: 1280, altura: 1280 })
  })

  it('nunca dá zero', () => {
    expect(dimensoesReduzidas(10000, 1)).toEqual({ largura: 1280, altura: 1 })
  })
})
