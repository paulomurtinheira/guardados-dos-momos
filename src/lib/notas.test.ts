import { describe, expect, it } from 'vitest'
import { colunasNota, maisRecentesPrimeiro, notaDaLinha, previa, validarNota } from './notas'

describe('notaDaLinha', () => {
  it('um texto em falta fica vazio', () => {
    expect(notaDaLinha({ id: 'n', titulo: 'T', texto: null, atualizado_em: 'x' }).texto).toBe('')
  })
})

describe('validarNota', () => {
  it('precisa de nome e respeita os limites', () => {
    expect(validarNota({ titulo: ' ', texto: '' })).toBe('Dá um nome à nota.')
    expect(validarNota({ titulo: 'x'.repeat(81), texto: '' })).toMatch(/80/)
    expect(validarNota({ titulo: 'ok', texto: 'x'.repeat(10001) })).toMatch(/10000/)
    expect(validarNota({ titulo: 'ok', texto: '' })).toBeNull()
  })
})

describe('colunasNota', () => {
  it('limpa o título, texto vazio fica nulo e o texto mantém as quebras de linha', () => {
    expect(colunasNota({ titulo: '  Viagens ', texto: '  ' })).toEqual({ titulo: 'Viagens', texto: null })
    expect(colunasNota({ titulo: 'a', texto: 'um\ndois' }).texto).toBe('um\ndois')
  })
})

describe('maisRecentesPrimeiro', () => {
  it('a alterada há menos tempo primeiro', () => {
    const notas = [
      { id: 'a', titulo: 'a', texto: '', atualizadoEm: '2026-01-01T00:00:00Z' },
      { id: 'b', titulo: 'b', texto: '', atualizadoEm: '2026-12-01T00:00:00Z' },
    ]
    expect(maisRecentesPrimeiro(notas).map((n) => n.id)).toEqual(['b', 'a'])
  })
})

describe('previa', () => {
  it('uma linha só, cortada com reticências', () => {
    expect(previa('um\n\ndois   três')).toBe('um dois três')
    expect(previa('x'.repeat(100), 10)).toBe('xxxxxxxxx…')
    expect(previa('curto')).toBe('curto')
  })
})
