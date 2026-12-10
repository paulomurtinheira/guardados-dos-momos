import { compararDias, lerIso, paraIso, type Dia } from './datas'

export interface Segredo {
  id: string
  donoId: string
  titulo: string
  texto: string | null
  revelaEm: Dia | null
  criadoEm: string
}

export interface LinhaSegredo {
  id: string
  dono_id: string
  titulo: string
  texto: string | null
  revela_em: string | null
  criado_em: string
}

export function segredoDaLinha(l: LinhaSegredo): Segredo {
  return {
    id: l.id,
    donoId: l.dono_id,
    titulo: l.titulo,
    texto: l.texto,
    revelaEm: l.revela_em ? lerIso(l.revela_em) : null,
    criadoEm: l.criado_em,
  }
}

export interface DadosSegredo {
  titulo: string
  texto: string
  revelaEm: Dia | null
}

export function validarSegredo(d: DadosSegredo): string | null {
  if (d.titulo.trim() === '') return 'Dá um nome à surpresa.'
  if (d.texto.length > 3000) return 'O texto pode ter no máximo 3000 letras.'
  return null
}

export function colunasSegredo(d: DadosSegredo) {
  return {
    titulo: d.titulo.trim(),
    texto: d.texto.trim() === '' ? null : d.texto.trim(),
    revela_em: d.revelaEm ? paraIso(d.revelaEm) : null,
  }
}

export const meusSegredos = (ss: Segredo[], eu: string | null) => ss.filter((s) => s.donoId === eu).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))

/** Os do par que já se revelaram. */
export function reveladosParaMim(ss: Segredo[], eu: string | null, hoje: Dia): Segredo[] {
  return ss
    .filter((s) => s.donoId !== eu && s.revelaEm && compararDias(s.revelaEm, hoje) <= 0)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
}
