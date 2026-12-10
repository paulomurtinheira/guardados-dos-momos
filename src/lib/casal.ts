import { lerIso, paraIso, type Dia } from './datas'

export interface Marcos {
  conhecemos: Dia
  namoro: Dia
}

export interface Casal {
  id: string
  codigoConvite: string
  /** null até o casal definir as duas datas. */
  marcos: Marcos | null
}

export interface Membro {
  /** Id estável da pessoa (não muda ao reinstalar a app). */
  id: string
  nome: string
  /** Emoji escolhido no perfil; null se ainda não escolheu. */
  avatar: string | null
}

/** Linha da tabela `casais` tal como chega da base de dados. */
export interface LinhaCasal {
  id: string
  codigo_convite: string
  conhecemos: string | null
  namoro: string | null
}

export function casalDaLinha(linha: LinhaCasal): Casal {
  const conhecemos = linha.conhecemos ? lerIso(linha.conhecemos) : null
  const namoro = linha.namoro ? lerIso(linha.namoro) : null
  return {
    id: linha.id,
    codigoConvite: linha.codigo_convite,
    marcos: conhecemos && namoro ? { conhecemos, namoro } : null,
  }
}

export function marcosParaLinha(marcos: Marcos): { conhecemos: string; namoro: string } {
  return { conhecemos: paraIso(marcos.conhecemos), namoro: paraIso(marcos.namoro) }
}

/** "3F9A0C12B7" -> "3F9A0-C12B7" */
export function formatarCodigo(codigo: string): string {
  return codigo.length === 10 ? `${codigo.slice(0, 5)}-${codigo.slice(5)}` : codigo
}
