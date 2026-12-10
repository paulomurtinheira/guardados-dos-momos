export const MAX_TITULO_NOTA = 80
export const MAX_TEXTO_NOTA = 10000

export interface Nota {
  id: string
  titulo: string
  texto: string
  atualizadoEm: string
}

/** Linha da tabela `notas` tal como chega da base de dados. */
export interface LinhaNota {
  id: string
  titulo: string
  texto: string | null
  atualizado_em: string
}

export function notaDaLinha(linha: LinhaNota): Nota {
  return { id: linha.id, titulo: linha.titulo, texto: linha.texto ?? '', atualizadoEm: linha.atualizado_em }
}

export interface DadosNota {
  titulo: string
  texto: string
}

/** Devolve a mensagem do primeiro problema, ou null se está tudo bem. */
export function validarNota(dados: DadosNota): string | null {
  if (dados.titulo.trim() === '') return 'Dá um nome à nota.'
  if (dados.titulo.trim().length > MAX_TITULO_NOTA) return `O nome tem no máximo ${MAX_TITULO_NOTA} letras.`
  if (dados.texto.length > MAX_TEXTO_NOTA) return `A nota tem no máximo ${MAX_TEXTO_NOTA} letras.`
  return null
}

/** As colunas a guardar na base de dados. */
export function colunasNota(dados: DadosNota) {
  return { titulo: dados.titulo.trim(), texto: dados.texto.trim() === '' ? null : dados.texto }
}

/** As alteradas há menos tempo primeiro. */
export function maisRecentesPrimeiro(notas: Nota[]): Nota[] {
  return [...notas].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
}

/** Uma linha de pré-visualização do texto, sem quebras de linha. */
export function previa(texto: string, max = 80): string {
  const linha = texto.replace(/\s+/g, ' ').trim()
  return linha.length <= max ? linha : `${linha.slice(0, max - 1).trimEnd()}…`
}
