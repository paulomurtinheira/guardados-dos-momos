import { describe, expect, it } from 'vitest'
import { PAINEIS_NOS, chaveDoPainel, painelGuardado } from './navegacao'

function armazem(valor: string | null) {
  return { getItem: () => valor }
}

describe('painelGuardado', () => {
  it('usa o painel guardado se ainda existir', () => {
    expect(painelGuardado(armazem('cartas'), 'nos', PAINEIS_NOS)).toBe('cartas')
  })

  it('volta ao primeiro se não houver nada ou o painel já não existir', () => {
    expect(painelGuardado(armazem(null), 'nos', PAINEIS_NOS)).toBe('recados')
    expect(painelGuardado(armazem('mapa'), 'nos', PAINEIS_NOS)).toBe('recados')
  })

  it('não rebenta se o armazenamento falhar', () => {
    const avaria = {
      getItem: () => {
        throw new Error('sem acesso')
      },
    }
    expect(painelGuardado(avaria, 'nos', PAINEIS_NOS)).toBe('recados')
  })

  it('cada separador tem a sua chave', () => {
    expect(chaveDoPainel('nos')).not.toBe(chaveDoPainel('organizar'))
  })
})
