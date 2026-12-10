import { describe, expect, it } from 'vitest'
import {
  colunasPresente,
  linkSeguro,
  listaDe,
  nomeDoSite,
  normalizarLink,
  presenteDaLinha,
  validarPresente,
  type Presente,
} from './presentes'

function presente(extra: Partial<Presente> & { id: string }): Presente {
  return {
    donoId: 'paulo',
    titulo: extra.id,
    link: null,
    nota: null,
    recebido: false,
    criadoEm: '2026-12-01T10:00:00Z',
    ...extra,
  }
}

describe('presenteDaLinha', () => {
  it('recebido_em preenchido quer dizer recebido', () => {
    const base = { id: 'p', dono_id: 'd', titulo: 'Livro', link: null, nota: null, criado_em: 'x' }
    expect(presenteDaLinha({ ...base, recebido_em: '2026-12-25T10:00:00Z' }).recebido).toBe(true)
    expect(presenteDaLinha({ ...base, recebido_em: null }).recebido).toBe(false)
  })
})

describe('normalizarLink', () => {
  it('vazio fica sem link', () => {
    expect(normalizarLink('   ')).toEqual({ ok: true, link: null })
  })

  it('acrescenta https quando falta', () => {
    expect(normalizarLink('www.loja.pt/livro')).toEqual({ ok: true, link: 'https://www.loja.pt/livro' })
  })

  it('mantém http e https', () => {
    expect(normalizarLink(' http://loja.pt ')).toEqual({ ok: true, link: 'http://loja.pt' })
    expect(normalizarLink('https://loja.pt/a?b=1')).toEqual({ ok: true, link: 'https://loja.pt/a?b=1' })
  })

  it('recusa outros protocolos e coisas que não são endereços', () => {
    expect(normalizarLink('javascript:alert(1)')).toEqual({ ok: false })
    expect(normalizarLink('ftp://loja.pt')).toEqual({ ok: false })
    expect(normalizarLink('data:text/html,<b>x</b>')).toEqual({ ok: false })
    expect(normalizarLink('um livro azul')).toEqual({ ok: false })
    expect(normalizarLink('localhost')).toEqual({ ok: false })
  })

  it('recusa links enormes', () => {
    expect(normalizarLink(`https://loja.pt/${'a'.repeat(500)}`)).toEqual({ ok: false })
  })
})

describe('validarPresente', () => {
  it('precisa de título', () => {
    expect(validarPresente({ titulo: ' ', link: '', nota: '' })).toBe('Escreve o que gostavas de receber.')
  })

  it('recusa um link torto, aceita sem link', () => {
    expect(validarPresente({ titulo: 'Livro', link: 'javascript:x', nota: '' })).toMatch(/link/)
    expect(validarPresente({ titulo: 'Livro', link: '', nota: '' })).toBeNull()
  })
})

describe('colunasPresente', () => {
  it('limpa espaços e põe vazios a nulo', () => {
    expect(colunasPresente({ titulo: '  Livro ', link: 'loja.pt', nota: '  ' })).toEqual({
      titulo: 'Livro',
      link: 'https://loja.pt',
      nota: null,
    })
  })
})

describe('nomeDoSite e linkSeguro', () => {
  it('mostra só o site', () => {
    expect(nomeDoSite('https://www.loja.pt/produto?x=1')).toBe('loja.pt')
  })

  it('só deixa pôr links http(s) num <a>', () => {
    expect(linkSeguro('https://loja.pt')).toBe('https://loja.pt')
    expect(linkSeguro('javascript:alert(1)')).toBeUndefined()
    expect(linkSeguro(null)).toBeUndefined()
  })
})

describe('listaDe', () => {
  it('separa por dono, por receber e recebidos, mais novos primeiro', () => {
    const { por_receber, recebidos } = listaDe(
      [
        presente({ id: 'velho', criadoEm: '2026-11-01T10:00:00Z' }),
        presente({ id: 'novo', criadoEm: '2026-12-05T10:00:00Z' }),
        presente({ id: 'dela', donoId: 'ela' }),
        presente({ id: 'tido', recebido: true }),
      ],
      'paulo',
    )
    expect(por_receber.map((p) => p.id)).toEqual(['novo', 'velho'])
    expect(recebidos.map((p) => p.id)).toEqual(['tido'])
  })
})
