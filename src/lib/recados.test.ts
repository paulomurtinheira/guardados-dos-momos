import { describe, expect, it } from 'vitest'
import {
  maisRecentesPrimeiro,
  porLer,
  recadoDaLinha,
  ultimoRecebido,
  validarRecado,
  type Recado,
} from './recados'

const r = (id: string, deId: string, criadoEm: string, lido = false): Recado => ({
  id,
  deId,
  texto: id,
  lido,
  criadoEm,
})

describe('recadoDaLinha', () => {
  it('lido_em preenchido quer dizer lido', () => {
    const base = { id: 'a', de_id: 'p', texto: 'oi', criado_em: 'x' }
    expect(recadoDaLinha({ ...base, lido_em: '2026-12-01T10:00:00Z' }).lido).toBe(true)
    expect(recadoDaLinha({ ...base, lido_em: null }).lido).toBe(false)
  })
})

describe('validarRecado', () => {
  it('não aceita vazio nem demasiado comprido', () => {
    expect(validarRecado('   ')).toBe('Escreve o recado.')
    expect(validarRecado('x'.repeat(301))).toMatch(/300/)
    expect(validarRecado('Bom dia')).toBeNull()
    expect(validarRecado('x'.repeat(300))).toBeNull()
  })
})

describe('ultimoRecebido e porLer', () => {
  const recados = [
    r('meu-recente', 'eu', '2026-12-09T10:00:00Z'),
    r('dela-velho', 'ela', '2026-12-01T10:00:00Z', true),
    r('dela-novo', 'ela', '2026-12-08T10:00:00Z'),
    r('dela-novissimo', 'ela', '2026-12-09T09:00:00Z'),
  ]

  it('o último recebido é o mais recente da outra pessoa', () => {
    expect(ultimoRecebido(recados, 'eu')?.id).toBe('dela-novissimo')
    expect(ultimoRecebido([r('so-meu', 'eu', '2026-12-01T10:00:00Z')], 'eu')).toBeNull()
    expect(ultimoRecebido([], 'eu')).toBeNull()
  })

  it('só conta por ler os da outra pessoa que não foram lidos', () => {
    expect(porLer(recados, 'eu')).toBe(2)
    expect(porLer(recados, 'ela')).toBe(1) // o meu recente, visto do lado dela
  })

  it('ordena do mais recente para o mais antigo', () => {
    expect(maisRecentesPrimeiro(recados).map((x) => x.id)).toEqual([
      'meu-recente',
      'dela-novissimo',
      'dela-novo',
      'dela-velho',
    ])
  })
})
