import { describe, expect, it } from 'vitest'
import { listasDasLinhas, progresso, validarItem, validarTituloLista } from './listas'

describe('listasDasLinhas', () => {
  const listas = [
    { id: 'velha', titulo: 'Compras', criado_em: '2026-11-01T10:00:00Z' },
    { id: 'nova', titulo: 'Filmes', criado_em: '2026-12-01T10:00:00Z' },
  ]
  const itens = [
    { id: 'i3', lista_id: 'nova', texto: 'Amélie', feito: true, criado_em: '2026-12-01T10:00:00Z' },
    { id: 'i1', lista_id: 'nova', texto: 'Paris, Texas', feito: false, criado_em: '2026-12-02T10:00:00Z' },
    { id: 'i2', lista_id: 'nova', texto: 'Perfect Days', feito: false, criado_em: '2026-12-01T12:00:00Z' },
    { id: 'x', lista_id: 'velha', texto: 'Leite', feito: false, criado_em: '2026-11-01T10:00:00Z' },
  ]

  it('a lista mais nova primeiro, cada uma com os seus itens', () => {
    const resultado = listasDasLinhas(listas, itens)
    expect(resultado.map((l) => l.id)).toEqual(['nova', 'velha'])
    expect(resultado[1].itens.map((i) => i.id)).toEqual(['x'])
  })

  it('itens por fazer primeiro, pela ordem em que foram escritos; riscados no fim', () => {
    const [nova] = listasDasLinhas(listas, itens)
    expect(nova.itens.map((i) => i.id)).toEqual(['i2', 'i1', 'i3'])
  })

  it('uma lista sem itens fica vazia', () => {
    const [lista] = listasDasLinhas([listas[0]], [])
    expect(lista.itens).toEqual([])
  })
})

describe('progresso', () => {
  it('conta os riscados e o total', () => {
    const [nova] = listasDasLinhas(
      [{ id: 'l', titulo: 'x', criado_em: 'a' }],
      [
        { id: '1', lista_id: 'l', texto: 'a', feito: true, criado_em: 'a' },
        { id: '2', lista_id: 'l', texto: 'b', feito: false, criado_em: 'b' },
      ],
    )
    expect(progresso(nova)).toEqual({ feitos: 1, total: 2 })
  })
})

describe('validações', () => {
  it('título da lista', () => {
    expect(validarTituloLista('  ')).toBe('Dá um nome à lista.')
    expect(validarTituloLista('x'.repeat(61))).toMatch(/60/)
    expect(validarTituloLista('Filmes')).toBeNull()
  })

  it('item', () => {
    expect(validarItem(' ')).toMatch(/acrescentar/)
    expect(validarItem('x'.repeat(121))).toMatch(/120/)
    expect(validarItem('Leite')).toBeNull()
  })
})
