import { describe, expect, it } from 'vitest'
import { CHAVE_TEMA, eraPreferencia, guardarPreferencia, lerPreferencia, resolverTema } from './tema'

function armazem(inicial?: string) {
  const dados = new Map<string, string>(inicial ? [[CHAVE_TEMA, inicial]] : [])
  return {
    dados,
    getItem: (c: string) => dados.get(c) ?? null,
    setItem: (c: string, v: string) => void dados.set(c, v),
  }
}

describe('tema claro/escuro', () => {
  it('"auto" segue o telemóvel', () => {
    expect(resolverTema('auto', true)).toBe('escuro')
    expect(resolverTema('auto', false)).toBe('claro')
  })

  it('claro e escuro ignoram o telemóvel', () => {
    expect(resolverTema('claro', true)).toBe('claro')
    expect(resolverTema('escuro', false)).toBe('escuro')
  })

  it('sem nada guardado, ou com lixo, é "auto"', () => {
    expect(lerPreferencia(armazem())).toBe('auto')
    expect(lerPreferencia(armazem('roxo'))).toBe('auto')
  })

  it('guarda e lê a escolha', () => {
    const a = armazem()
    guardarPreferencia(a, 'escuro')
    expect(lerPreferencia(a)).toBe('escuro')
  })

  it('não rebenta se o armazenamento falhar', () => {
    const estragado = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('cheio')
      },
    }
    expect(lerPreferencia(estragado)).toBe('auto')
    expect(() => guardarPreferencia(estragado, 'claro')).not.toThrow()
  })

  it('só aceita as três preferências', () => {
    expect(['auto', 'claro', 'escuro'].every(eraPreferencia)).toBe(true)
    expect(eraPreferencia('dark')).toBe(false)
    expect(eraPreferencia(null)).toBe(false)
  })
})
