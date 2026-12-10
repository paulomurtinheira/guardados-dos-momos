import { describe, expect, it } from 'vitest'
import {
  colunasParaGuardar,
  dateDaLinha,
  feitos,
  proximos,
  validarDate,
  type DadosDate,
  type DateCasal,
  type LinhaDate,
} from './dates'

const HOJE = { ano: 2026, mes: 12, dia: 10 }

function date(extra: Partial<DateCasal> & { id: string }): DateCasal {
  return {
    titulo: extra.id,
    local: null,
    nota: null,
    estado: 'ideia',
    quando: null,
    foto: null,
    criadoEm: '2026-12-01T10:00:00Z',
    ...extra,
  }
}

const dados = (extra: Partial<DadosDate> = {}): DadosDate => ({
  titulo: 'Jantar no rio',
  local: '',
  nota: '',
  estado: 'ideia',
  quando: null,
  ...extra,
})

describe('dateDaLinha', () => {
  it('converte o dia e mantém o resto', () => {
    const linha: LinhaDate = {
      id: 'd1',
      titulo: 'Cinema',
      local: 'Colombo',
      nota: null,
      estado: 'feito',
      quando: '2026-11-02',
      foto: 'c1/a.jpg',
      criado_em: '2026-11-03T20:00:00Z',
    }
    expect(dateDaLinha(linha)).toEqual({
      id: 'd1',
      titulo: 'Cinema',
      local: 'Colombo',
      nota: null,
      estado: 'feito',
      quando: { ano: 2026, mes: 11, dia: 2 },
      foto: 'c1/a.jpg',
      criadoEm: '2026-11-03T20:00:00Z',
    })
  })

  it('uma ideia não tem dia', () => {
    const linha: LinhaDate = {
      id: 'd2',
      titulo: 'Escape room',
      local: null,
      nota: null,
      estado: 'ideia',
      quando: null,
      foto: null,
      criado_em: '2026-11-03T20:00:00Z',
    }
    expect(dateDaLinha(linha).quando).toBeNull()
  })
})

describe('validarDate', () => {
  it('precisa de nome', () => {
    expect(validarDate(dados({ titulo: '   ' }), HOJE)).toBe('Escreve o nome do date.')
  })

  it('uma ideia só precisa de nome', () => {
    expect(validarDate(dados(), HOJE)).toBeNull()
  })

  it('marcado e feito precisam de dia', () => {
    expect(validarDate(dados({ estado: 'marcado' }), HOJE)).toBe('Escolhe o dia.')
    expect(validarDate(dados({ estado: 'feito' }), HOJE)).toBe('Escolhe o dia.')
  })

  it('um date feito não pode ser no futuro, mas hoje serve', () => {
    expect(
      validarDate(dados({ estado: 'feito', quando: { ano: 2026, mes: 12, dia: 11 } }), HOJE),
    ).toBe('Um date que já fizeram não pode estar no futuro.')
    expect(validarDate(dados({ estado: 'feito', quando: HOJE }), HOJE)).toBeNull()
  })

  it('um date marcado pode ser no futuro', () => {
    expect(
      validarDate(dados({ estado: 'marcado', quando: { ano: 2027, mes: 1, dia: 1 } }), HOJE),
    ).toBeNull()
  })
})

describe('colunasParaGuardar', () => {
  it('limpa espaços e põe vazios a nulo', () => {
    expect(colunasParaGuardar(dados({ titulo: '  Jantar  ', local: '  ', nota: ' Levar flores ' }))).toEqual({
      titulo: 'Jantar',
      local: null,
      nota: 'Levar flores',
      estado: 'ideia',
      quando: null,
    })
  })

  it('guarda o dia só quando há dia a guardar', () => {
    expect(colunasParaGuardar(dados({ estado: 'marcado', quando: { ano: 2026, mes: 12, dia: 25 } })).quando).toBe(
      '2026-12-25',
    )
    // uma ideia ignora o dia
    expect(colunasParaGuardar(dados({ estado: 'ideia', quando: { ano: 2026, mes: 12, dia: 25 } })).quando).toBeNull()
  })
})

describe('proximos', () => {
  it('põe os marcados primeiro por ordem de dia, depois as ideias mais novas', () => {
    const lista = proximos([
      date({ id: 'ideia-velha', criadoEm: '2026-11-01T10:00:00Z' }),
      date({ id: 'marcado-tarde', estado: 'marcado', quando: { ano: 2027, mes: 2, dia: 14 } }),
      date({ id: 'feito', estado: 'feito', quando: { ano: 2026, mes: 10, dia: 1 } }),
      date({ id: 'ideia-nova', criadoEm: '2026-12-05T10:00:00Z' }),
      date({ id: 'marcado-cedo', estado: 'marcado', quando: { ano: 2026, mes: 12, dia: 24 } }),
    ])
    expect(lista.map((d) => d.id)).toEqual(['marcado-cedo', 'marcado-tarde', 'ideia-nova', 'ideia-velha'])
  })
})

describe('feitos', () => {
  it('só os feitos, do mais recente para o mais antigo', () => {
    const lista = feitos([
      date({ id: 'a', estado: 'feito', quando: { ano: 2026, mes: 3, dia: 1 } }),
      date({ id: 'ideia' }),
      date({ id: 'b', estado: 'feito', quando: { ano: 2026, mes: 11, dia: 1 } }),
      date({ id: 'c', estado: 'feito', quando: { ano: 2025, mes: 5, dia: 9 } }),
    ])
    expect(lista.map((d) => d.id)).toEqual(['b', 'a', 'c'])
  })

  it('no mesmo dia, o mais recente de criar primeiro', () => {
    const dia = { ano: 2026, mes: 6, dia: 1 }
    const lista = feitos([
      date({ id: 'antigo', estado: 'feito', quando: dia, criadoEm: '2026-06-01T10:00:00Z' }),
      date({ id: 'novo', estado: 'feito', quando: dia, criadoEm: '2026-06-01T22:00:00Z' }),
    ])
    expect(lista.map((d) => d.id)).toEqual(['novo', 'antigo'])
  })
})
