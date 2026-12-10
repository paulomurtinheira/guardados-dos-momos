import { describe, expect, it } from 'vitest'
import {
  decompor,
  diasEntre,
  lerIso,
  mesesCompletos,
  paraIso,
  proximoMesversario,
  somarMeses,
} from './datas'

const d = (ano: number, mes: number, dia: number) => ({ ano, mes, dia })

describe('lerIso / paraIso', () => {
  it('lê datas válidas e converte de volta', () => {
    expect(lerIso('2024-10-18')).toEqual(d(2024, 10, 18))
    expect(paraIso(d(2024, 9, 10))).toBe('2024-09-10')
  })

  it('aceita 29 de fevereiro só em anos bissextos', () => {
    expect(lerIso('2024-02-29')).toEqual(d(2024, 2, 29))
    expect(lerIso('2025-02-29')).toBeNull()
  })

  it('rejeita datas impossíveis e formatos errados', () => {
    expect(lerIso('2024-02-30')).toBeNull()
    expect(lerIso('2024-13-01')).toBeNull()
    expect(lerIso('18/10/2024')).toBeNull()
    expect(lerIso('')).toBeNull()
  })
})

describe('diasEntre', () => {
  it('conta dias entre datas', () => {
    expect(diasEntre(d(2024, 9, 10), d(2024, 10, 18))).toBe(38)
    expect(diasEntre(d(2024, 12, 31), d(2025, 1, 1))).toBe(1)
    expect(diasEntre(d(2024, 2, 28), d(2024, 3, 1))).toBe(2) // 2024 é bissexto
    expect(diasEntre(d(2025, 2, 28), d(2025, 3, 1))).toBe(1)
  })

  it('devolve 0 no mesmo dia', () => {
    expect(diasEntre(d(2026, 12, 10), d(2026, 12, 10))).toBe(0)
  })

  it('não é afetado pelas mudanças de hora', () => {
    expect(diasEntre(d(2026, 3, 28), d(2026, 3, 30))).toBe(2)
    expect(diasEntre(d(2026, 10, 24), d(2026, 10, 26))).toBe(2)
  })
})

describe('somarMeses', () => {
  it('mantém o dia e muda de ano quando é preciso', () => {
    expect(somarMeses(d(2024, 11, 15), 3)).toEqual(d(2025, 2, 15))
    expect(somarMeses(d(2024, 12, 15), 1)).toEqual(d(2025, 1, 15))
    expect(somarMeses(d(2024, 10, 18), 26)).toEqual(d(2026, 12, 18))
  })

  it('usa o último dia do mês quando o dia não existe', () => {
    expect(somarMeses(d(2025, 1, 31), 1)).toEqual(d(2025, 2, 28))
    expect(somarMeses(d(2024, 1, 31), 1)).toEqual(d(2024, 2, 29))
    expect(somarMeses(d(2024, 8, 31), 1)).toEqual(d(2024, 9, 30))
  })
})

describe('mesesCompletos e decompor', () => {
  const namoro = d(2024, 10, 18)

  it('conta meses inteiros', () => {
    expect(mesesCompletos(namoro, d(2024, 11, 17))).toBe(0)
    expect(mesesCompletos(namoro, d(2024, 11, 18))).toBe(1)
    expect(mesesCompletos(namoro, d(2026, 12, 10))).toBe(25)
  })

  it('decompõe em anos, meses e dias', () => {
    expect(decompor(namoro, d(2026, 12, 10))).toEqual({ anos: 2, meses: 1, dias: 22 })
    expect(decompor(namoro, d(2025, 10, 18))).toEqual({ anos: 1, meses: 0, dias: 0 })
    expect(decompor(namoro, namoro)).toEqual({ anos: 0, meses: 0, dias: 0 })
  })

  it('trata inícios no fim do mês', () => {
    expect(mesesCompletos(d(2025, 1, 31), d(2025, 2, 28))).toBe(1)
    expect(decompor(d(2025, 1, 31), d(2025, 3, 1))).toEqual({ anos: 0, meses: 1, dias: 1 })
  })

  it('não dá valores negativos se a data for futura', () => {
    expect(mesesCompletos(d(2027, 1, 1), d(2026, 12, 10))).toBe(0)
    expect(decompor(d(2027, 1, 1), d(2026, 12, 10)).dias).toBe(0)
  })
})

describe('proximoMesversario', () => {
  const namoro = d(2024, 10, 18)

  it('devolve o próximo e quantos dias faltam', () => {
    expect(proximoMesversario(namoro, d(2026, 12, 10))).toEqual({
      n: 26,
      data: d(2026, 12, 18),
      diasAte: 8,
    })
  })

  it('devolve 0 dias quando é hoje', () => {
    expect(proximoMesversario(namoro, d(2026, 12, 18))).toEqual({
      n: 26,
      data: d(2026, 12, 18),
      diasAte: 0,
    })
  })

  it('o primeiro mesversário é o mês 1, não o dia do início', () => {
    expect(proximoMesversario(namoro, namoro)).toEqual({
      n: 1,
      data: d(2024, 11, 18),
      diasAte: 31,
    })
  })

  it('funciona com inícios no fim do mês', () => {
    expect(proximoMesversario(d(2025, 1, 31), d(2025, 2, 28))).toEqual({
      n: 1,
      data: d(2025, 2, 28),
      diasAte: 0,
    })
  })
})
