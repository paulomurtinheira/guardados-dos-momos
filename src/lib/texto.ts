import type { Dia, Duracao } from './datas'

export const plural = (n: number, singular: string, pluralForma: string) =>
  n === 1 ? singular : pluralForma

export function formatarData(d: Dia): string {
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(d.ano, d.mes - 1, d.dia))
}

/** "2 anos, 1 mês e 22 dias" */
export function descreverDuracao({ anos, meses, dias }: Duracao): string {
  const partes: string[] = []
  if (anos > 0) partes.push(`${anos} ${plural(anos, 'ano', 'anos')}`)
  if (meses > 0) partes.push(`${meses} ${plural(meses, 'mês', 'meses')}`)
  if (dias > 0) partes.push(`${dias} ${plural(dias, 'dia', 'dias')}`)
  if (partes.length === 0) return 'Hoje é o primeiro dia'
  if (partes.length === 1) return partes[0]
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`
}

/** 26 -> "26 meses"; 24 -> "2 anos" */
export function rotuloMeses(n: number): string {
  if (n % 12 === 0) {
    const anos = n / 12
    return `${anos} ${plural(anos, 'ano', 'anos')}`
  }
  return `${n} ${plural(n, 'mês', 'meses')}`
}

/** "9 dez., 14:32" a partir de um instante ISO (hora do telemóvel). */
export function formatarMomento(iso: string): string {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return ''
  return new Intl.DateTimeFormat('pt-PT', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
}