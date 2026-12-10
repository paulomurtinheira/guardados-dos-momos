import { compararDias, lerIso, type Dia } from './datas'

export interface FotoAlbum {
  id: string
  caminho: string
  legenda: string | null
  sitio: string | null
  dia: Dia
  criadoEm: string
}

export interface LinhaFotoAlbum {
  id: string
  caminho: string
  legenda: string | null
  sitio: string | null
  dia: string
  criado_em: string
}

export function fotoAlbumDaLinha(l: LinhaFotoAlbum): FotoAlbum | null {
  const dia = lerIso(l.dia)
  return dia ? { id: l.id, caminho: l.caminho, legenda: l.legenda, sitio: l.sitio, dia, criadoEm: l.criado_em } : null
}

/** Mais recentes primeiro. */
export function ordenarAlbum(fotos: FotoAlbum[]): FotoAlbum[] {
  return [...fotos].sort((a, b) => compararDias(b.dia, a.dia) || b.criadoEm.localeCompare(a.criadoEm))
}

export interface Sitio {
  nome: string
  fotos: number
}

/** Os sítios que aparecem nas fotos, do que tem mais fotos para o que tem menos. */
export function sitiosDoAlbum(fotos: FotoAlbum[]): Sitio[] {
  const contas = new Map<string, { nome: string; fotos: number }>()
  for (const f of fotos) {
    const nome = f.sitio?.trim()
    if (!nome) continue
    const chave = nome.toLowerCase()
    const atual = contas.get(chave) ?? { nome, fotos: 0 }
    atual.fotos += 1
    contas.set(chave, atual)
  }
  return [...contas.values()].sort((a, b) => b.fotos - a.fotos || a.nome.localeCompare(b.nome))
}

export function doSitio(fotos: FotoAlbum[], sitio: string | null): FotoAlbum[] {
  if (!sitio) return fotos
  return fotos.filter((f) => f.sitio?.trim().toLowerCase() === sitio.toLowerCase())
}
