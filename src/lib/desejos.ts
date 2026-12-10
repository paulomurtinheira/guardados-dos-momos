import { lerIso, type Dia } from './datas'

export const CATEGORIAS = [
  { id: 'viagem', emoji: '✈️', nome: 'Viagens' },
  { id: 'comida', emoji: '🍝', nome: 'Comida' },
  { id: 'experiencia', emoji: '🎢', nome: 'Experiências' },
  { id: 'outro', emoji: '⭐', nome: 'Outros' },
] as const

export type CategoriaId = (typeof CATEGORIAS)[number]['id']

export const emojiDaCategoria = (id: string) => CATEGORIAS.find((c) => c.id === id)?.emoji ?? '⭐'

export interface Desejo {
  id: string
  titulo: string
  categoria: CategoriaId
  feitoEm: Dia | null
  criadoEm: string
}

export interface LinhaDesejo {
  id: string
  titulo: string
  categoria: string
  feito_em: string | null
  criado_em: string
}

export function desejoDaLinha(l: LinhaDesejo): Desejo {
  const categoria = CATEGORIAS.some((c) => c.id === l.categoria) ? (l.categoria as CategoriaId) : 'outro'
  return { id: l.id, titulo: l.titulo, categoria, feitoEm: l.feito_em ? lerIso(l.feito_em) : null, criadoEm: l.criado_em }
}

export function validarDesejo(titulo: string): string | null {
  const t = titulo.trim()
  if (t === '') return 'Escreve o desejo.'
  if (t.length > 80) return 'O desejo pode ter no máximo 80 letras.'
  return null
}

export function porRealizar(ds: Desejo[]): Desejo[] {
  return ds.filter((d) => !d.feitoEm).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
}

export function realizados(ds: Desejo[]): Desejo[] {
  return ds
    .filter((d) => d.feitoEm)
    .sort((a, b) => (b.feitoEm && a.feitoEm ? paraNumero(b.feitoEm) - paraNumero(a.feitoEm) : 0))
}

const paraNumero = (d: Dia) => d.ano * 10000 + d.mes * 100 + d.dia
