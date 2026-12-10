import { describe, expect, it } from 'vitest'
import {
  agruparPorMes,
  colunasMemoria,
  diasDoMes,
  fotosQueFaltam,
  grelhaDoMes,
  memoriasDoMesPorDia,
  memoriasDasLinhas,
  ordenarMemorias,
  validarMemoria,
  type Memoria,
} from './memorias'

const HOJE = { ano: 2026, mes: 12, dia: 10 }

function memoria(id: string, dia: string, extra: Partial<Memoria> = {}): Memoria {
  const [ano, mes, d] = dia.split('-').map(Number)
  return {
    id,
    titulo: id,
    texto: null,
    dia: { ano, mes, dia: d },
    criadoEm: '2026-12-01T10:00:00Z',
    fotos: [],
    ...extra,
  }
}

describe('memoriasDasLinhas', () => {
  it('junta as fotos a cada memória, por ordem', () => {
    const lista = memoriasDasLinhas(
      [{ id: 'm1', titulo: 'Jantar', texto: null, dia: '2025-02-14', criado_em: 'x' }],
      [
        { id: 'f2', memoria_id: 'm1', caminho: 'c/2.jpg', ordem: 2 },
        { id: 'f0', memoria_id: 'm1', caminho: 'c/0.jpg', ordem: 0 },
        { id: 'fx', memoria_id: 'outra', caminho: 'c/x.jpg', ordem: 0 },
      ],
    )
    expect(lista).toHaveLength(1)
    expect(lista[0].dia).toEqual({ ano: 2025, mes: 2, dia: 14 })
    expect(lista[0].fotos.map((f) => f.id)).toEqual(['f0', 'f2'])
  })

  it('uma memória sem fotos fica com lista vazia, e um dia ilegível é ignorado', () => {
    const lista = memoriasDasLinhas(
      [
        { id: 'm1', titulo: 'a', texto: null, dia: '2025-02-14', criado_em: 'x' },
        { id: 'm2', titulo: 'b', texto: null, dia: 'lixo', criado_em: 'x' },
      ],
      [],
    )
    expect(lista.map((m) => m.id)).toEqual(['m1'])
    expect(lista[0].fotos).toEqual([])
  })
})

describe('validarMemoria', () => {
  const dados = { titulo: 'Jantar', texto: '', dia: { ano: 2026, mes: 12, dia: 1 } }

  it('precisa de nome e de dia', () => {
    expect(validarMemoria({ ...dados, titulo: '  ' }, HOJE)).toBe('Dá um nome a esta memória.')
    expect(validarMemoria({ ...dados, dia: null }, HOJE)).toBe('Escolhe o dia.')
  })

  it('não aceita o futuro, mas hoje serve', () => {
    expect(validarMemoria({ ...dados, dia: { ano: 2026, mes: 12, dia: 11 } }, HOJE)).toBe(
      'Uma memória não pode ser do futuro.',
    )
    expect(validarMemoria({ ...dados, dia: HOJE }, HOJE)).toBeNull()
  })
})

describe('colunasMemoria', () => {
  it('limpa espaços, texto vazio fica nulo e o dia vai em ISO', () => {
    expect(colunasMemoria({ titulo: '  Jantar ', texto: '  ', dia: { ano: 2025, mes: 3, dia: 7 } })).toEqual({
      titulo: 'Jantar',
      texto: null,
      dia: '2025-03-07',
    })
  })
})

describe('ordenarMemorias', () => {
  it('mais recente primeiro; no mesmo dia, a criada mais tarde primeiro', () => {
    const lista = ordenarMemorias([
      memoria('velha', '2025-01-01'),
      memoria('cedo', '2026-03-05', { criadoEm: '2026-03-05T08:00:00Z' }),
      memoria('tarde', '2026-03-05', { criadoEm: '2026-03-05T22:00:00Z' }),
    ])
    expect(lista.map((m) => m.id)).toEqual(['tarde', 'cedo', 'velha'])
  })
})

describe('agruparPorMes', () => {
  it('um capítulo por mês, do mais recente para o mais antigo', () => {
    const capitulos = agruparPorMes([
      memoria('a', '2025-10-18'),
      memoria('b', '2026-12-01'),
      memoria('c', '2025-10-02'),
      memoria('d', '2026-12-09'),
      memoria('e', '2024-12-31'),
    ])
    expect(capitulos.map((c) => c.chave)).toEqual(['2026-12', '2025-10', '2024-12'])
    expect(capitulos[0].memorias.map((m) => m.id)).toEqual(['d', 'b'])
    expect(capitulos[1].memorias.map((m) => m.id)).toEqual(['a', 'c'])
  })

  it('o título do mês vem em português', () => {
    const [capitulo] = agruparPorMes([memoria('a', '2026-12-01')])
    expect(capitulo.titulo).toBe('dezembro de 2026')
  })

  it('sem memórias não há capítulos', () => {
    expect(agruparPorMes([])).toEqual([])
  })
})

describe('fotosQueFaltam', () => {
  it('até 6, nunca negativo', () => {
    expect(fotosQueFaltam(0)).toBe(6)
    expect(fotosQueFaltam(4)).toBe(2)
    expect(fotosQueFaltam(6)).toBe(0)
    expect(fotosQueFaltam(9)).toBe(0)
  })
})

describe('calendário', () => {
  it('conta os dias do mês, também em anos bissextos', () => {
    expect(diasDoMes(2024, 2)).toBe(29)
    expect(diasDoMes(2025, 2)).toBe(28)
    expect(diasDoMes(2026, 12)).toBe(31)
    expect(diasDoMes(2026, 4)).toBe(30)
  })

  it('a grelha começa na segunda-feira', () => {
    // 1 de janeiro de 2024 foi uma segunda-feira
    const jan = grelhaDoMes(2024, 1)
    expect(jan[0][0]).toBe(1)
    expect(jan[0]).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(jan).toHaveLength(5)
    expect(jan[4]).toEqual([29, 30, 31, null, null, null, null])
  })

  it('deixa casas vazias antes do dia 1 e só tem semanas inteiras', () => {
    // 1 de fevereiro de 2024 foi uma quinta-feira: três casas vazias
    const fev = grelhaDoMes(2024, 2)
    expect(fev[0]).toEqual([null, null, null, 1, 2, 3, 4])
    expect(fev.flat().filter((d) => d !== null)).toHaveLength(29)
    expect(fev.every((semana) => semana.length === 7)).toBe(true)
  })

  it('um domingo no dia 1 fica na última casa da primeira semana', () => {
    // 1 de setembro de 2024 foi um domingo
    expect(grelhaDoMes(2024, 9)[0]).toEqual([null, null, null, null, null, null, 1])
  })

  it('agrupa as memórias do mês por dia, ignorando outros meses', () => {
    const lista = [
      memoria('a', '2026-12-10'),
      memoria('b', '2026-12-10', { criadoEm: '2026-12-10T20:00:00Z' }),
      memoria('c', '2026-12-25'),
      memoria('d', '2026-11-10'),
      memoria('e', '2025-12-10'),
    ]
    const porDia = memoriasDoMesPorDia(lista, 2026, 12)
    expect([...porDia.keys()].sort((x, y) => x - y)).toEqual([10, 25])
    expect(porDia.get(10)?.map((m) => m.id)).toEqual(['b', 'a'])
  })
})
