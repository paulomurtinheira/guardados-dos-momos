import { type Dia } from './datas'
import type { DateCasal } from './dates'
import type { Memoria } from './memorias'

export interface Lembranca {
  tipo: 'memoria' | 'date'
  id: string
  titulo: string
  /** Há quantos anos foi. */
  anos: number
}

const bissexto = (ano: number) => (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0

/** Mesmo dia e mês, num ano anterior. Um 29 de fevereiro lembra-se a 28 de fevereiro nos anos sem 29. */
function mesmoDia(dia: Dia, hoje: Dia): boolean {
  if (dia.ano >= hoje.ano) return false
  if (dia.mes === hoje.mes && dia.dia === hoje.dia) return true
  return dia.mes === 2 && dia.dia === 29 && !bissexto(hoje.ano) && hoje.mes === 2 && hoje.dia === 28
}

/** As memórias e os dates já feitos que aconteceram neste dia em anos anteriores. */
export function nesteDia(memorias: Memoria[], dates: DateCasal[], hoje: Dia): Lembranca[] {
  const lista: Lembranca[] = []
  for (const m of memorias) {
    if (mesmoDia(m.dia, hoje)) lista.push({ tipo: 'memoria', id: m.id, titulo: m.titulo, anos: hoje.ano - m.dia.ano })
  }
  for (const d of dates) {
    if (d.estado === 'feito' && d.quando && mesmoDia(d.quando, hoje)) {
      lista.push({ tipo: 'date', id: d.id, titulo: d.titulo, anos: hoje.ano - d.quando.ano })
    }
  }
  return lista.sort((a, b) => a.anos - b.anos || a.titulo.localeCompare(b.titulo))
}
