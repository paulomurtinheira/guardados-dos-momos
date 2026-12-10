import { describe, expect, it } from 'vitest'
import {
  avisoDeMesversario,
  curto,
  hojeEmLisboa,
  mesversarioHoje,
  tratarPedido,
  type Aviso,
  type Base,
  type Enviar,
  type Linha,
  type ResultadoEnvio,
  type Subscricao,
} from './logica'

const CASAL = '11111111-1111-4111-8111-111111111111'
const PAULO = '22222222-2222-4222-8222-222222222221'
const ELA = '22222222-2222-4222-8222-222222222222'
const RECADO = '33333333-3333-4333-8333-333333333333'

interface Cenario {
  linhas?: Record<string, Linha>
  namoro?: string | null
  dates?: Array<{ id: string; casal_id: string; titulo: string }>
  subs?: Array<Subscricao & { membro_id: string }>
  respostas?: Record<string, ResultadoEnvio>
}

function sub(membro: string, nome: string, extra: Partial<Subscricao> = {}) {
  return {
    id: `sub-${nome}`,
    membro_id: membro,
    endpoint: `https://fcm.googleapis.com/${nome}`,
    p256dh: 'p',
    auth: 'a',
    novidades: true,
    ...extra,
  }
}

function montar(c: Cenario = {}) {
  const enviados: Array<{ para: string; aviso: Aviso }> = []
  const esquecidas: string[] = []
  const reservas = new Set<string>()
  const subs = c.subs ?? [sub(PAULO, 'paulo'), sub(ELA, 'ela')]

  const base: Base = {
    linha: async (tabela, id) => c.linhas?.[`${tabela}:${id}`] ?? null,
    membrosDoCasal: async (casalId) =>
      casalId === CASAL
        ? [
            { id: PAULO, nome: 'Paulo', casal_id: CASAL },
            { id: ELA, nome: 'Ela', casal_id: CASAL },
          ]
        : [],
    subscricoesDe: async (ids) => subs.filter((s) => ids.includes(s.membro_id)),
    casaisComNamoro: async () => (c.namoro ? [{ id: CASAL, namoro: c.namoro }] : []),
    datesMarcadosEm: async () => c.dates ?? [],
    reservar: async (chave) => {
      if (reservas.has(chave)) return false
      reservas.add(chave)
      return true
    },
    esquecerSubscricao: async (id) => {
      esquecidas.push(id)
    },
  }
  const enviar: Enviar = async (s, aviso) => {
    enviados.push({ para: s.id, aviso })
    return c.respostas?.[s.id] ?? 'ok'
  }
  return { base, enviar, enviados, esquecidas }
}

const recado = (texto: string): Record<string, Linha> => ({
  [`recados:${RECADO}`]: { id: RECADO, casal_id: CASAL, de_id: PAULO, texto },
})

describe('curto', () => {
  it('deixa o texto curto como está e junta espaços', () => {
    expect(curto('  olá   mundo ', 20)).toBe('olá mundo')
  })
  it('corta com reticências e não parte emojis', () => {
    expect(curto('💗💗💗💗💗', 3)).toBe('💗💗…')
  })
})

describe('hojeEmLisboa', () => {
  it('usa o fuso de Lisboa no inverno e no verão', () => {
    expect(hojeEmLisboa(new Date('2026-12-10T07:30:00Z'))).toMatchObject({ iso: '2026-12-10', hora: 7 })
    expect(hojeEmLisboa(new Date('2026-07-10T07:30:00Z'))).toMatchObject({ iso: '2026-07-10', hora: 8 })
  })
  it('muda de dia à meia-noite de Lisboa, não à de UTC', () => {
    expect(hojeEmLisboa(new Date('2026-07-10T23:30:00Z'))).toMatchObject({ iso: '2026-07-11', hora: 0 })
  })
})

describe('mesversarioHoje', () => {
  it('conta os meses no dia certo', () => {
    expect(mesversarioHoje('2024-02-03', { ano: 2026, mes: 12, dia: 3 })).toBe(34)
  })
  it('não há mesversário nos outros dias, nem no próprio dia do namoro', () => {
    expect(mesversarioHoje('2024-02-03', { ano: 2026, mes: 12, dia: 4 })).toBeNull()
    expect(mesversarioHoje('2024-02-03', { ano: 2024, mes: 2, dia: 3 })).toBeNull()
  })
  it('em meses mais curtos usa o último dia', () => {
    expect(mesversarioHoje('2024-01-31', { ano: 2025, mes: 2, dia: 28 })).toBe(13)
    expect(mesversarioHoje('2024-01-31', { ano: 2025, mes: 2, dia: 27 })).toBeNull()
  })
  it('recusa datas mal formadas', () => {
    expect(mesversarioHoje('lixo', { ano: 2026, mes: 1, dia: 1 })).toBeNull()
  })
})

describe('avisoDeMesversario', () => {
  it('fala em meses, e em anos quando são anos inteiros', () => {
    expect(avisoDeMesversario(5, ['A', 'B']).titulo).toBe('💗 Hoje fazem 5 meses!')
    expect(avisoDeMesversario(12, ['A', 'B']).titulo).toBe('💗 1 ano juntos!')
    expect(avisoDeMesversario(24, ['A', 'B']).titulo).toBe('💗 2 anos juntos!')
  })
})

describe('recado', () => {
  it('chega só à outra pessoa, com o nome e o texto', async () => {
    const t = montar({ linhas: recado('Bom dia, meu amor') })
    const r = await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    expect(r).toEqual({ enviados: 1 })
    expect(t.enviados).toEqual([
      { para: 'sub-ela', aviso: { titulo: '💌 Paulo', corpo: 'Bom dia, meu amor', etiqueta: `recado-${RECADO}` } },
    ])
  })

  it('repetir o pedido não envia outra vez', async () => {
    const t = montar({ linhas: recado('Olá') })
    await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    const r = await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    expect(r).toEqual({ motivo: 'repetido', enviados: 0 })
    expect(t.enviados).toHaveLength(1)
  })

  it('vai mesmo para quem desligou as novidades', async () => {
    const t = montar({
      linhas: recado('Olá'),
      subs: [sub(PAULO, 'paulo'), sub(ELA, 'ela', { novidades: false })],
    })
    expect((await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)).enviados).toBe(1)
  })

  it('um id que não existe não envia nada', async () => {
    const t = montar()
    const r = await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    expect(r).toEqual({ motivo: 'nao_encontrado', enviados: 0 })
    expect(t.enviados).toHaveLength(0)
  })

  it('esquece subscrições que já não existem', async () => {
    const t = montar({ linhas: recado('Olá'), respostas: { 'sub-ela': 'expirada' } })
    const r = await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    expect(r.enviados).toBe(0)
    expect(t.esquecidas).toEqual(['sub-ela'])
  })

  it('uma falha passageira não esquece a subscrição', async () => {
    const t = montar({ linhas: recado('Olá'), respostas: { 'sub-ela': 'falhou' } })
    await tratarPedido({ tipo: 'recado', id: RECADO }, t.base, t.enviar)
    expect(t.esquecidas).toEqual([])
  })
})

describe('novidades', () => {
  const ID = '44444444-4444-4444-8444-444444444444'

  it('uma memória nova avisa a outra pessoa', async () => {
    const t = montar({
      linhas: { [`memorias:${ID}`]: { id: ID, casal_id: CASAL, criado_por: ELA, titulo: 'Praia' } },
    })
    await tratarPedido({ tipo: 'memoria', id: ID }, t.base, t.enviar)
    expect(t.enviados).toHaveLength(1)
    expect(t.enviados[0]).toMatchObject({
      para: 'sub-paulo',
      aviso: { titulo: '📖 Memória nova', corpo: 'Ela guardou “Praia”' },
    })
  })

  it('quem desligou as novidades não recebe', async () => {
    const t = montar({
      linhas: { [`notas:${ID}`]: { id: ID, casal_id: CASAL, criado_por: ELA, titulo: 'Viagem' } },
      subs: [sub(PAULO, 'paulo', { novidades: false })],
    })
    expect((await tratarPedido({ tipo: 'nota', id: ID }, t.base, t.enviar)).enviados).toBe(0)
  })

  it('um presente avisa quem não é o dono', async () => {
    const t = montar({
      linhas: { [`presentes:${ID}`]: { id: ID, casal_id: CASAL, dono_id: PAULO, titulo: 'Livro' } },
    })
    await tratarPedido({ tipo: 'presente', id: ID }, t.base, t.enviar)
    expect(t.enviados.map((e) => e.para)).toEqual(['sub-ela'])
  })
})

describe('pedidos inválidos', () => {
  it.each([
    [{ tipo: 'apagar-tudo' }],
    [{ tipo: 'constructor' }],
    [{ tipo: 'toString', id: RECADO }],
    [{}],
    [null],
    ['texto'],
  ])('recusa %j', async (pedido) => {
    const t = montar()
    const r = await tratarPedido(pedido, t.base, t.enviar)
    expect(r.erro).toBe('tipo_invalido')
    expect(t.enviados).toHaveLength(0)
  })

  it.each([['x'], ["1' or 1=1"], [42], [undefined]])('recusa o id %j', async (id) => {
    const t = montar()
    const r = await tratarPedido({ tipo: 'recado', id }, t.base, t.enviar)
    expect(r.erro).toBe('id_invalido')
  })
})

describe('diário', () => {
  const DE_MANHA = new Date('2026-12-03T09:00:00Z')

  it('avisa os dois no mesversário', async () => {
    const t = montar({ namoro: '2024-02-03' })
    const r = await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, DE_MANHA)
    expect(r.enviados).toBe(2)
    expect(t.enviados[0].aviso).toMatchObject({ titulo: '💗 Hoje fazem 34 meses!', corpo: 'Paulo & Ela' })
  })

  it('não repete se for chamado outra vez no mesmo dia', async () => {
    const t = montar({ namoro: '2024-02-03' })
    await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, DE_MANHA)
    const r = await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, new Date('2026-12-03T14:00:00Z'))
    expect(r.enviados).toBe(0)
    expect(t.enviados).toHaveLength(2)
  })

  it('num dia sem mesversário não avisa', async () => {
    const t = montar({ namoro: '2024-02-03' })
    const r = await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, new Date('2026-12-04T09:00:00Z'))
    expect(r.enviados).toBe(0)
  })

  it('lembra os dois de um date marcado para hoje', async () => {
    const DATE = '55555555-5555-4555-8555-555555555555'
    const t = montar({ dates: [{ id: DATE, casal_id: CASAL, titulo: 'Jantar no Bairro' }] })
    const r = await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, DE_MANHA)
    expect(r.enviados).toBe(2)
    expect(t.enviados[0].aviso).toMatchObject({ titulo: '🎟️ Hoje há date!', corpo: 'Jantar no Bairro' })
  })

  it('de madrugada não acorda ninguém', async () => {
    const t = montar({ namoro: '2024-02-03' })
    const r = await tratarPedido({ tipo: 'diario' }, t.base, t.enviar, new Date('2026-12-03T05:00:00Z'))
    expect(r).toEqual({ motivo: 'cedo_demais', enviados: 0 })
  })
})
