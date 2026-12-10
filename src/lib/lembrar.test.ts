import { describe, expect, it } from 'vitest'
import { CHAVE_CASAL, esquecerCasal, lembrarCasal, lerCasalLembrado, type Armazem } from './lembrar'

function armazemVazio(): Armazem & { dados: Map<string, string> } {
  const dados = new Map<string, string>()
  return {
    dados,
    getItem: (c) => dados.get(c) ?? null,
    setItem: (c, v) => void dados.set(c, v),
    removeItem: (c) => void dados.delete(c),
  }
}

describe('lembrar o casal neste telemóvel', () => {
  it('guarda o código limpo e o nome, e lê-os de volta', () => {
    const a = armazemVazio()
    lembrarCasal(a, { codigo: '3f9a0-c12b7', nome: '  Paulo ' })
    expect(lerCasalLembrado(a)).toEqual({ codigo: '3F9A0C12B7', nome: 'Paulo' })
  })

  it('não guarda nada sem código ou sem nome', () => {
    const a = armazemVazio()
    lembrarCasal(a, { codigo: '', nome: 'Paulo' })
    lembrarCasal(a, { codigo: '3F9A0C12B7', nome: '   ' })
    expect(a.dados.size).toBe(0)
  })

  it('sem nada guardado, ou com lixo, devolve null', () => {
    const a = armazemVazio()
    expect(lerCasalLembrado(a)).toBeNull()
    a.setItem(CHAVE_CASAL, 'não é json')
    expect(lerCasalLembrado(a)).toBeNull()
    a.setItem(CHAVE_CASAL, '{"codigo":1,"nome":"x"}')
    expect(lerCasalLembrado(a)).toBeNull()
    a.setItem(CHAVE_CASAL, 'null')
    expect(lerCasalLembrado(a)).toBeNull()
  })

  it('esquecer apaga', () => {
    const a = armazemVazio()
    lembrarCasal(a, { codigo: '3F9A0C12B7', nome: 'Paulo' })
    esquecerCasal(a)
    expect(lerCasalLembrado(a)).toBeNull()
  })

  it('se o armazenamento falhar, não rebenta', () => {
    const estragado: Armazem = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('cheio')
      },
      removeItem: () => {
        throw new Error('bloqueado')
      },
    }
    expect(() => lembrarCasal(estragado, { codigo: '3F9A0C12B7', nome: 'Paulo' })).not.toThrow()
    expect(lerCasalLembrado(estragado)).toBeNull()
    expect(() => esquecerCasal(estragado)).not.toThrow()
  })
})
