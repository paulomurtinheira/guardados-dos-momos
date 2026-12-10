import { compararDias, lerIso, paraIso, type Dia } from './datas'

export const HUMORES = [
  { emoji: '😍', nome: 'Apaixonado' },
  { emoji: '😊', nome: 'Feliz' },
  { emoji: '🥰', nome: 'Carinhoso' },
  { emoji: '😌', nome: 'Tranquilo' },
  { emoji: '😴', nome: 'Cansado' },
  { emoji: '😕', nome: 'Em baixo' },
  { emoji: '😤', nome: 'Stressado' },
  { emoji: '🤒', nome: 'Doente' },
] as const

export const MAX_NOTA_HUMOR = 80

export interface Humor {
  id: string
  membroId: string
  dia: Dia
  emoji: string
  nota: string | null
}

export interface LinhaHumor {
  id: string
  membro_id: string
  dia: string
  emoji: string
  nota: string | null
}

export function humorDaLinha(l: LinhaHumor): Humor | null {
  const dia = lerIso(l.dia)
  return dia ? { id: l.id, membroId: l.membro_id, dia, emoji: l.emoji, nota: l.nota } : null
}

export function humorDoDia(humores: Humor[], membroId: string | null, dia: Dia): Humor | null {
  if (!membroId) return null
  return humores.find((h) => h.membroId === membroId && compararDias(h.dia, dia) === 0) ?? null
}

export interface DiaDeHumor {
  chave: string
  dia: Dia
  humores: Humor[]
}

/** Os últimos `dias` dias com algum humor, do mais recente para o mais antigo. */
export function historico(humores: Humor[], dias = 14): DiaDeHumor[] {
  const porDia = new Map<string, DiaDeHumor>()
  for (const h of humores) {
    const chave = paraIso(h.dia)
    const atual = porDia.get(chave) ?? { chave, dia: h.dia, humores: [] }
    atual.humores.push(h)
    porDia.set(chave, atual)
  }
  return [...porDia.values()].sort((a, b) => compararDias(b.dia, a.dia)).slice(0, dias)
}

/** O emoji que mais se repete (em empate, o mais recente); null sem humores. */
export function maisFrequente(humores: Humor[]): string | null {
  if (humores.length === 0) return null
  const contas = new Map<string, { n: number; ultimo: Dia }>()
  for (const h of humores) {
    const c = contas.get(h.emoji) ?? { n: 0, ultimo: h.dia }
    c.n += 1
    if (compararDias(h.dia, c.ultimo) > 0) c.ultimo = h.dia
    contas.set(h.emoji, c)
  }
  return [...contas.entries()].sort((a, b) => b[1].n - a[1].n || compararDias(b[1].ultimo, a[1].ultimo))[0][0]
}
