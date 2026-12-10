import { compararDias, diasEntre, type Dia } from './datas'
import type { Marcos } from './casal'
import type { FotoAlbum } from './album'
import type { DateCasal } from './dates'
import type { Desejo } from './desejos'
import type { Humor } from './humor'
import { maisFrequente } from './humor'
import type { Memoria } from './memorias'
import { mediaTier, TIERS, type Tier } from './tiers'

export interface EntradaBalanco {
  ano: number
  hoje: Dia
  marcos: Marcos | null
  memorias: Memoria[]
  dates: DateCasal[]
  /** date id -> (pessoa id -> tier) */
  tiers: Record<string, Record<string, Tier>>
  desejos: Desejo[]
  humores: Humor[]
  album: FotoAlbum[]
}

export interface Balanco {
  ano: number
  memorias: number
  fotos: number
  fotosSoltas: number
  datesFeitos: number
  melhorDate: { titulo: string; tier: Tier } | null
  /** 1 a 12 */
  mesDeMaisMemorias: { mes: number; memorias: number } | null
  desejosRealizados: number
  humorMaisFrequente: string | null
  /** Dias do ano em que já estavam juntos (até hoje). */
  diasJuntos: number
  /** Nada para mostrar neste ano. */
  vazio: boolean
}

/** Os anos para escolher: do mais antigo com dados (ou o do namoro) até ao atual. */
export function anosDisponiveis(e: Pick<EntradaBalanco, 'hoje' | 'marcos' | 'memorias' | 'dates'>): number[] {
  const anos = [e.hoje.ano]
  if (e.marcos) anos.push(e.marcos.namoro.ano)
  for (const m of e.memorias) anos.push(m.dia.ano)
  for (const d of e.dates) if (d.quando) anos.push(d.quando.ano)
  const primeiro = Math.min(...anos)
  return Array.from({ length: e.hoje.ano - primeiro + 1 }, (_, i) => e.hoje.ano - i)
}

export function calcularBalanco(e: EntradaBalanco): Balanco {
  const doAno = e.memorias.filter((m) => m.dia.ano === e.ano)
  const porMes = new Map<number, number>()
  for (const m of doAno) porMes.set(m.dia.mes, (porMes.get(m.dia.mes) ?? 0) + 1)
  const mes = [...porMes.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]

  const feitos = e.dates.filter((d) => d.estado === 'feito' && d.quando?.ano === e.ano)
  let melhor: { titulo: string; tier: Tier } | null = null
  for (const d of feitos) {
    const tier = mediaTier(Object.values(e.tiers[d.id] ?? {}))
    if (tier && (!melhor || TIERS.indexOf(tier) < TIERS.indexOf(melhor.tier))) melhor = { titulo: d.titulo, tier }
  }

  const inicioAno: Dia = { ano: e.ano, mes: 1, dia: 1 }
  const fimAno: Dia = { ano: e.ano, mes: 12, dia: 31 }
  let diasJuntos = 0
  if (e.marcos) {
    const de = compararDias(e.marcos.namoro, inicioAno) > 0 ? e.marcos.namoro : inicioAno
    const ate = compararDias(e.hoje, fimAno) < 0 ? e.hoje : fimAno
    diasJuntos = Math.max(0, diasEntre(de, ate) + 1)
  }

  const fotosSoltas = e.album.filter((f) => f.dia.ano === e.ano).length
  const desejosRealizados = e.desejos.filter((d) => d.feitoEm?.ano === e.ano).length
  const humoresDoAno = e.humores.filter((h) => h.dia.ano === e.ano)

  return {
    ano: e.ano,
    memorias: doAno.length,
    fotos: doAno.reduce((soma, m) => soma + m.fotos.length, 0),
    fotosSoltas,
    datesFeitos: feitos.length,
    melhorDate: melhor,
    mesDeMaisMemorias: mes ? { mes: mes[0], memorias: mes[1] } : null,
    desejosRealizados,
    humorMaisFrequente: maisFrequente(humoresDoAno),
    diasJuntos,
    vazio: doAno.length + feitos.length + desejosRealizados + fotosSoltas + humoresDoAno.length === 0,
  }
}
