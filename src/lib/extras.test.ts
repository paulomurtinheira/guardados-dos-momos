import { describe, expect, it } from 'vitest'
import { fotoAlbumDaLinha, doSitio, ordenarAlbum, sitiosDoAlbum } from './album'
import { anosDisponiveis, calcularBalanco } from './balanco'
import { aEsperar, cartaDaLinha, enviadasAbertas, porLer, recebidas, validarCarta, type Carta } from './cartas'
import { colunasContagem, descreverFalta, diasAte, passadas, porVir, validarContagem, type Contagem } from './contagens'
import type { DateCasal } from './dates'
import { desejoDaLinha, porRealizar, realizados, validarDesejo } from './desejos'
import { historico, humorDoDia, maisFrequente, type Humor } from './humor'
import type { Memoria } from './memorias'
import { nesteDia } from './nesteDia'
import { PERGUNTAS, perguntaDoDia, validarResposta } from './perguntas'
import { colunasSegredo, meusSegredos, reveladosParaMim, validarSegredo, type Segredo } from './segredos'

const HOJE = { ano: 2026, mes: 12, dia: 10 }
const d = (iso: string) => {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return { ano, mes, dia }
}

const memoria = (id: string, dia: string, fotos = 0): Memoria => ({
  id,
  titulo: id,
  texto: null,
  dia: d(dia),
  criadoEm: '2026-01-01T00:00:00Z',
  fotos: Array.from({ length: fotos }, (_, i) => ({ id: `${id}${i}`, caminho: 'x', ordem: i })),
})

const date = (id: string, quando: string | null, estado: DateCasal['estado'] = 'feito'): DateCasal => ({
  id,
  titulo: id,
  local: null,
  nota: null,
  estado,
  quando: quando ? d(quando) : null,
  foto: null,
  criadoEm: 'x',
})

describe('nesteDia', () => {
  it('encontra memórias e dates feitos do mesmo dia em anos anteriores', () => {
    const r = nesteDia(
      [memoria('a', '2025-12-10'), memoria('b', '2024-12-10'), memoria('c', '2025-12-11'), memoria('d', '2026-12-10')],
      [date('x', '2023-12-10'), date('y', '2025-12-10', 'marcado'), date('z', '2025-12-10')],
      HOJE,
    )
    expect(r.map((l) => `${l.tipo}:${l.id}:${l.anos}`)).toEqual(['memoria:a:1', 'date:z:1', 'memoria:b:2', 'date:x:3'])
  })

  it('29 de fevereiro lembra-se a 28 nos anos sem 29', () => {
    const m = [memoria('bissexto', '2024-02-29')]
    expect(nesteDia(m, [], { ano: 2026, mes: 2, dia: 28 })).toHaveLength(1)
    expect(nesteDia(m, [], { ano: 2028, mes: 2, dia: 28 })).toHaveLength(0)
    expect(nesteDia(m, [], { ano: 2028, mes: 2, dia: 29 })).toHaveLength(1)
  })

  it('sem nada, devolve vazio', () => {
    expect(nesteDia([], [], HOJE)).toEqual([])
  })
})

describe('contagens', () => {
  const c = (id: string, dia: string): Contagem => ({ id, titulo: id, dia: d(dia), emoji: null })

  it('ordena as que vêm e as que passaram', () => {
    const lista = [c('longe', '2027-03-01'), c('hoje', '2026-12-10'), c('ontem', '2026-12-09'), c('perto', '2026-12-20')]
    expect(porVir(lista, HOJE).map((x) => x.id)).toEqual(['hoje', 'perto', 'longe'])
    expect(passadas(lista, HOJE).map((x) => x.id)).toEqual(['ontem'])
    expect(diasAte(c('p', '2026-12-20'), HOJE)).toBe(10)
  })

  it('descreve quanto falta', () => {
    expect(descreverFalta(0)).toBe('É hoje! 🎉')
    expect(descreverFalta(1)).toBe('É amanhã!')
    expect(descreverFalta(25)).toBe('Faltam 25 dias')
    expect(descreverFalta(-1)).toBe('Foi ontem')
    expect(descreverFalta(-9)).toBe('Foi há 9 dias')
  })

  it('valida', () => {
    expect(validarContagem({ titulo: ' ', dia: d('2027-01-01'), emoji: '' }, HOJE)).not.toBeNull()
    expect(validarContagem({ titulo: 'X', dia: null, emoji: '' }, HOJE)).not.toBeNull()
    expect(validarContagem({ titulo: 'X', dia: d('2026-12-09'), emoji: '' }, HOJE)).not.toBeNull()
    expect(validarContagem({ titulo: 'X', dia: HOJE, emoji: '' }, HOJE)).toBeNull()
    expect(colunasContagem({ titulo: ' X ', dia: d('2027-01-05'), emoji: ' ' })).toEqual({ titulo: 'X', dia: '2027-01-05', emoji: null })
  })
})

describe('humor', () => {
  const h = (id: string, membro: string, dia: string, emoji: string): Humor => ({ id, membroId: membro, dia: d(dia), emoji, nota: null })

  it('encontra o humor de hoje de uma pessoa', () => {
    const lista = [h('1', 'a', '2026-12-10', '😍'), h('2', 'b', '2026-12-10', '😴'), h('3', 'a', '2026-12-09', '😊')]
    expect(humorDoDia(lista, 'a', HOJE)?.emoji).toBe('😍')
    expect(humorDoDia(lista, 'c', HOJE)).toBeNull()
    expect(humorDoDia(lista, null, HOJE)).toBeNull()
  })

  it('o histórico agrupa por dia, do mais recente, e limita', () => {
    const lista = [h('1', 'a', '2026-12-08', '😍'), h('2', 'b', '2026-12-10', '😴'), h('3', 'a', '2026-12-10', '😊')]
    const hist = historico(lista, 2)
    expect(hist.map((x) => x.chave)).toEqual(['2026-12-10', '2026-12-08'])
    expect(hist[0].humores).toHaveLength(2)
    expect(historico(lista, 1)).toHaveLength(1)
  })

  it('o mais frequente desempata pelo mais recente', () => {
    expect(maisFrequente([])).toBeNull()
    expect(maisFrequente([h('1', 'a', '2026-12-01', '😍'), h('2', 'a', '2026-12-02', '😍'), h('3', 'a', '2026-12-03', '😴')])).toBe('😍')
    expect(maisFrequente([h('1', 'a', '2026-12-01', '😍'), h('2', 'a', '2026-12-05', '😴')])).toBe('😴')
  })
})

describe('perguntas', () => {
  it('a pergunta é a mesma para o mesmo dia e muda no dia seguinte', () => {
    expect(perguntaDoDia(HOJE)).toBe(perguntaDoDia({ ...HOJE }))
    expect(perguntaDoDia(HOJE)).not.toBe(perguntaDoDia({ ...HOJE, dia: 11 }))
  })

  it('percorre todas e volta ao princípio; dias antes da referência também dão pergunta', () => {
    const vistas = new Set<string>()
    for (let i = 0; i < PERGUNTAS.length; i++) vistas.add(perguntaDoDia({ ano: 2026, mes: 1, dia: 1 + i }))
    expect(vistas.size).toBe(PERGUNTAS.length)
    expect(PERGUNTAS).toContain(perguntaDoDia({ ano: 2020, mes: 5, dia: 3 }))
    expect(new Set(PERGUNTAS).size).toBe(PERGUNTAS.length)
  })

  it('valida a resposta', () => {
    expect(validarResposta('  ')).not.toBeNull()
    expect(validarResposta('x'.repeat(501))).not.toBeNull()
    expect(validarResposta('Olá')).toBeNull()
  })
})

describe('cartas', () => {
  const carta = (id: string, de: string, abre: string, lida: string | null = null): Carta => ({
    id,
    deId: de,
    titulo: id,
    texto: 'x',
    abreEm: d(abre),
    lidaEm: lida,
    criadoEm: 'x',
  })
  const lista = [
    carta('minha-futura', 'eu', '2027-01-01'),
    carta('minha-futura2', 'eu', '2026-12-20'),
    carta('minha-aberta', 'eu', '2026-12-01'),
    carta('dela-nova', 'ela', '2026-12-10'),
    carta('dela-lida', 'ela', '2026-11-01', 'x'),
  ]

  it('separa as cartas pelos estados', () => {
    expect(porLer(lista, 'eu', HOJE).map((c) => c.id)).toEqual(['dela-nova'])
    expect(recebidas(lista, 'eu', HOJE).map((c) => c.id)).toEqual(['dela-nova', 'dela-lida'])
    expect(aEsperar(lista, 'eu', HOJE).map((c) => c.id)).toEqual(['minha-futura2', 'minha-futura'])
    expect(enviadasAbertas(lista, 'eu', HOJE).map((c) => c.id)).toEqual(['minha-aberta'])
  })

  it('uma carta que abre hoje já conta como aberta', () => {
    expect(porLer([carta('h', 'ela', '2026-12-10')], 'eu', HOJE)).toHaveLength(1)
  })

  it('valida e lê linhas', () => {
    expect(validarCarta({ titulo: '', texto: 'x', abreEm: HOJE }, HOJE)).not.toBeNull()
    expect(validarCarta({ titulo: 'x', texto: ' ', abreEm: HOJE }, HOJE)).not.toBeNull()
    expect(validarCarta({ titulo: 'x', texto: 'x', abreEm: null }, HOJE)).not.toBeNull()
    expect(validarCarta({ titulo: 'x', texto: 'x', abreEm: d('2026-12-09') }, HOJE)).not.toBeNull()
    expect(validarCarta({ titulo: 'x', texto: 'x', abreEm: HOJE }, HOJE)).toBeNull()
    expect(cartaDaLinha({ id: '1', de_id: 'a', titulo: 't', texto: 'x', abre_em: 'xx', lida_em: null, criado_em: 'x' })).toBeNull()
  })
})

describe('desejos', () => {
  const linha = (id: string, categoria: string, feito: string | null, criado: string) => ({ id, titulo: id, categoria, feito_em: feito, criado_em: criado })

  it('separa por realizar e realizados, e categorias desconhecidas viram "outro"', () => {
    const ds = [
      desejoDaLinha(linha('a', 'viagem', null, '2026-01-01')),
      desejoDaLinha(linha('b', 'comida', null, '2026-02-01')),
      desejoDaLinha(linha('c', 'estranha', '2026-03-01', '2026-01-01')),
      desejoDaLinha(linha('e', 'outro', '2026-05-01', '2026-01-01')),
    ]
    expect(porRealizar(ds).map((x) => x.id)).toEqual(['b', 'a'])
    expect(realizados(ds).map((x) => x.id)).toEqual(['e', 'c'])
    expect(ds[2].categoria).toBe('outro')
  })

  it('valida o título', () => {
    expect(validarDesejo(' ')).not.toBeNull()
    expect(validarDesejo('x'.repeat(81))).not.toBeNull()
    expect(validarDesejo('Ver a aurora')).toBeNull()
  })
})

describe('álbum', () => {
  const f = (id: string, dia: string, sitio: string | null) =>
    fotoAlbumDaLinha({ id, caminho: `c/${id}`, legenda: null, sitio, dia, criado_em: id })!

  it('ordena e agrupa por sítio sem distinguir maiúsculas', () => {
    const fotos = [f('1', '2026-01-01', 'Lisboa'), f('2', '2026-03-01', 'lisboa'), f('3', '2026-02-01', 'Porto'), f('4', '2026-04-01', null)]
    expect(ordenarAlbum(fotos).map((x) => x.id)).toEqual(['4', '2', '3', '1'])
    expect(sitiosDoAlbum(fotos)).toEqual([
      { nome: 'Lisboa', fotos: 2 },
      { nome: 'Porto', fotos: 1 },
    ])
    expect(doSitio(fotos, 'LISBOA')).toHaveLength(2)
    expect(doSitio(fotos, null)).toHaveLength(4)
  })

  it('ignora linhas com dia ilegível', () => {
    expect(fotoAlbumDaLinha({ id: '1', caminho: 'x', legenda: null, sitio: null, dia: 'xx', criado_em: 'x' })).toBeNull()
  })
})

describe('segredos', () => {
  const s = (id: string, dono: string, revela: string | null): Segredo => ({ id, donoId: dono, titulo: id, texto: null, revelaEm: revela ? d(revela) : null, criadoEm: id })

  it('separa os meus dos que o par já revelou', () => {
    const lista = [s('a', 'eu', null), s('b', 'ela', '2026-12-10'), s('c', 'ela', '2027-01-01'), s('d', 'ela', null)]
    expect(meusSegredos(lista, 'eu').map((x) => x.id)).toEqual(['a'])
    expect(reveladosParaMim(lista, 'eu', HOJE).map((x) => x.id)).toEqual(['b'])
  })

  it('valida e prepara as colunas', () => {
    expect(validarSegredo({ titulo: ' ', texto: '', revelaEm: null })).not.toBeNull()
    expect(validarSegredo({ titulo: 'x', texto: 'y'.repeat(3001), revelaEm: null })).not.toBeNull()
    expect(colunasSegredo({ titulo: ' x ', texto: ' ', revelaEm: d('2027-02-03') })).toEqual({ titulo: 'x', texto: null, revela_em: '2027-02-03' })
  })
})

describe('balanço do ano', () => {
  const base = {
    ano: 2026,
    hoje: HOJE,
    marcos: { conhecemos: d('2023-11-05'), namoro: d('2024-03-18') },
    memorias: [memoria('a', '2026-03-01', 2), memoria('b', '2026-03-15', 1), memoria('c', '2026-07-01'), memoria('velha', '2025-03-01', 4)],
    dates: [date('d1', '2026-02-01'), date('d2', '2026-05-01'), date('d3', '2025-05-01'), date('d4', '2026-06-01', 'marcado')],
    tiers: { d1: { x: 'A' as const, y: 'A' as const }, d2: { x: 'S' as const, y: 'S' as const } },
    desejos: [desejoDaLinha({ id: '1', titulo: 'x', categoria: 'viagem', feito_em: '2026-04-01', criado_em: 'x' })],
    humores: [{ id: '1', membroId: 'x', dia: d('2026-06-01'), emoji: '😍', nota: null }],
    album: [fotoAlbumDaLinha({ id: '1', caminho: 'x', legenda: null, sitio: null, dia: '2026-01-01', criado_em: 'x' })!],
  }

  it('conta o que aconteceu no ano', () => {
    const b = calcularBalanco(base)
    expect(b.memorias).toBe(3)
    expect(b.fotos).toBe(3)
    expect(b.datesFeitos).toBe(2)
    expect(b.melhorDate).toEqual({ titulo: 'd2', tier: 'S' })
    expect(b.mesDeMaisMemorias).toEqual({ mes: 3, memorias: 2 })
    expect(b.desejosRealizados).toBe(1)
    expect(b.humorMaisFrequente).toBe('😍')
    expect(b.fotosSoltas).toBe(1)
    expect(b.vazio).toBe(false)
  })

  it('dias juntos: o ano todo até hoje, ou a partir do namoro', () => {
    expect(calcularBalanco(base).diasJuntos).toBe(344) // 1 jan a 10 dez de 2026
    expect(calcularBalanco({ ...base, ano: 2024 }).diasJuntos).toBe(289) // 18 mar a 31 dez de 2024 (bissexto)
    expect(calcularBalanco({ ...base, ano: 2023 }).diasJuntos).toBe(0)
    expect(calcularBalanco({ ...base, marcos: null }).diasJuntos).toBe(0)
  })

  it('um ano sem nada está vazio', () => {
    expect(calcularBalanco({ ...base, ano: 2022 }).vazio).toBe(true)
  })

  it('lista os anos disponíveis do atual para trás', () => {
    expect(anosDisponiveis(base)).toEqual([2026, 2025, 2024])
    expect(anosDisponiveis({ ...base, marcos: null, memorias: [], dates: [] })).toEqual([2026])
  })
})
