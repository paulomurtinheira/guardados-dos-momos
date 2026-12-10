import { describe, expect, it } from 'vitest'
import { casalDaLinha, formatarCodigo, marcosParaLinha } from './casal'

describe('casalDaLinha', () => {
  it('converte as datas quando as duas existem', () => {
    const casal = casalDaLinha({
      id: 'c1',
      codigo_convite: '3F9A0C12B7',
      conhecemos: '2024-09-10',
      namoro: '2024-10-18',
    })
    expect(casal.marcos).toEqual({
      conhecemos: { ano: 2024, mes: 9, dia: 10 },
      namoro: { ano: 2024, mes: 10, dia: 18 },
    })
    expect(casal.codigoConvite).toBe('3F9A0C12B7')
  })

  it('não tem marcos se faltar uma data ou se vier inválida', () => {
    const base = { id: 'c1', codigo_convite: 'X' }
    expect(casalDaLinha({ ...base, conhecemos: null, namoro: null }).marcos).toBeNull()
    expect(casalDaLinha({ ...base, conhecemos: '2024-09-10', namoro: null }).marcos).toBeNull()
    expect(casalDaLinha({ ...base, conhecemos: '2024-09-10', namoro: '2024-02-30' }).marcos).toBeNull()
  })
})

describe('marcosParaLinha', () => {
  it('converte de volta para o formato da base de dados', () => {
    expect(
      marcosParaLinha({
        conhecemos: { ano: 2024, mes: 9, dia: 10 },
        namoro: { ano: 2024, mes: 10, dia: 18 },
      }),
    ).toEqual({ conhecemos: '2024-09-10', namoro: '2024-10-18' })
  })
})

describe('formatarCodigo', () => {
  it('separa o código em dois grupos de cinco', () => {
    expect(formatarCodigo('3F9A0C12B7')).toBe('3F9A0-C12B7')
  })

  it('deixa passar códigos com outro tamanho', () => {
    expect(formatarCodigo('ABC')).toBe('ABC')
  })
})
