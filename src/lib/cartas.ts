import { compararDias, lerIso, paraIso, type Dia } from './datas'

export const MAX_CARTA = 5000

export interface Carta {
  id: string
  deId: string
  titulo: string
  texto: string
  abreEm: Dia
  lidaEm: string | null
  criadoEm: string
}

export interface LinhaCarta {
  id: string
  de_id: string
  titulo: string
  texto: string
  abre_em: string
  lida_em: string | null
  criado_em: string
}

export function cartaDaLinha(l: LinhaCarta): Carta | null {
  const abreEm = lerIso(l.abre_em)
  return abreEm
    ? { id: l.id, deId: l.de_id, titulo: l.titulo, texto: l.texto, abreEm, lidaEm: l.lida_em, criadoEm: l.criado_em }
    : null
}

export interface DadosCarta {
  titulo: string
  texto: string
  abreEm: Dia | null
}

export function validarCarta(d: DadosCarta, hoje: Dia): string | null {
  if (d.titulo.trim() === '') return 'Dá um título à carta.'
  if (d.texto.trim() === '') return 'Escreve a carta.'
  if (d.texto.length > MAX_CARTA) return `A carta pode ter no máximo ${MAX_CARTA} letras.`
  if (!d.abreEm) return 'Escolhe o dia em que abre.'
  if (compararDias(d.abreEm, hoje) < 0) return 'A carta tem de abrir hoje ou mais tarde.'
  return null
}

export function colunasCarta(d: DadosCarta) {
  return { titulo: d.titulo.trim(), texto: d.texto.trim(), abre_em: d.abreEm ? paraIso(d.abreEm) : '' }
}

const jaAbriu = (c: Carta, hoje: Dia) => compararDias(c.abreEm, hoje) <= 0

/** Cartas do par que já abriram e ainda não li. */
export function porLer(cartas: Carta[], eu: string | null, hoje: Dia): Carta[] {
  return cartas.filter((c) => c.deId !== eu && jaAbriu(c, hoje) && !c.lidaEm)
}

/** Cartas do par que já abriram, da mais recente para a mais antiga. */
export function recebidas(cartas: Carta[], eu: string | null, hoje: Dia): Carta[] {
  return cartas.filter((c) => c.deId !== eu && jaAbriu(c, hoje)).sort((a, b) => compararDias(b.abreEm, a.abreEm))
}

/** As que escrevi e ainda não abriram, da que abre primeiro para a que abre depois. */
export function aEsperar(cartas: Carta[], eu: string | null, hoje: Dia): Carta[] {
  return cartas.filter((c) => c.deId === eu && !jaAbriu(c, hoje)).sort((a, b) => compararDias(a.abreEm, b.abreEm))
}

/** As que escrevi e já abriram. */
export function enviadasAbertas(cartas: Carta[], eu: string | null, hoje: Dia): Carta[] {
  return cartas.filter((c) => c.deId === eu && jaAbriu(c, hoje)).sort((a, b) => compararDias(b.abreEm, a.abreEm))
}
