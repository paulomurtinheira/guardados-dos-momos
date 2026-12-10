import { compararDias, diasEntre, lerIso, paraIso, type Dia } from './datas'

export interface Contagem {
  id: string
  titulo: string
  dia: Dia
  emoji: string | null
}

export interface LinhaContagem {
  id: string
  titulo: string
  dia: string
  emoji: string | null
}

export function contagemDaLinha(l: LinhaContagem): Contagem | null {
  const dia = lerIso(l.dia)
  return dia ? { id: l.id, titulo: l.titulo, dia, emoji: l.emoji } : null
}

export interface DadosContagem {
  titulo: string
  dia: Dia | null
  emoji: string
}

export function validarContagem(d: DadosContagem, hoje: Dia): string | null {
  if (d.titulo.trim() === '') return 'Dá um nome à contagem (por exemplo, "Viagem a Paris").'
  if (!d.dia) return 'Escolhe o dia.'
  if (compararDias(d.dia, hoje) < 0) return 'Escolhe um dia que ainda não passou.'
  return null
}

export function colunasContagem(d: DadosContagem) {
  return {
    titulo: d.titulo.trim(),
    dia: d.dia ? paraIso(d.dia) : '',
    emoji: d.emoji.trim() === '' ? null : d.emoji.trim(),
  }
}

/** Dias que faltam (0 = hoje, negativo = já passou). */
export const diasAte = (c: Contagem, hoje: Dia) => diasEntre(hoje, c.dia)

/** As que ainda vêm (incluindo hoje), da mais próxima para a mais distante. */
export function porVir(cs: Contagem[], hoje: Dia): Contagem[] {
  return cs.filter((c) => diasAte(c, hoje) >= 0).sort((a, b) => compararDias(a.dia, b.dia))
}

/** As que já passaram, da mais recente para a mais antiga. */
export function passadas(cs: Contagem[], hoje: Dia): Contagem[] {
  return cs.filter((c) => diasAte(c, hoje) < 0).sort((a, b) => compararDias(b.dia, a.dia))
}

export function descreverFalta(dias: number): string {
  if (dias === 0) return 'É hoje! 🎉'
  if (dias === 1) return 'É amanhã!'
  if (dias > 1) return `Faltam ${dias} dias`
  const atras = -dias
  return atras === 1 ? 'Foi ontem' : `Foi há ${atras} dias`
}
