export const MAX_RECADO = 300

export interface Recado {
  id: string
  /** Quem escreveu. */
  deId: string
  texto: string
  /** Quem recebeu já viu. */
  lido: boolean
  criadoEm: string
}

/** Linha da tabela `recados` tal como chega da base de dados. */
export interface LinhaRecado {
  id: string
  de_id: string
  texto: string
  lido_em: string | null
  criado_em: string
}

export function recadoDaLinha(linha: LinhaRecado): Recado {
  return {
    id: linha.id,
    deId: linha.de_id,
    texto: linha.texto,
    lido: linha.lido_em !== null,
    criadoEm: linha.criado_em,
  }
}

/** Devolve a mensagem do problema, ou null se está tudo bem. */
export function validarRecado(texto: string): string | null {
  if (texto.trim() === '') return 'Escreve o recado.'
  if (texto.trim().length > MAX_RECADO) return `No máximo ${MAX_RECADO} letras.`
  return null
}

/** Do mais recente para o mais antigo. */
export function maisRecentesPrimeiro(recados: Recado[]): Recado[] {
  return [...recados].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
}

/** O recado mais recente que a outra pessoa me deixou. */
export function ultimoRecebido(recados: Recado[], eu: string): Recado | null {
  return maisRecentesPrimeiro(recados).find((r) => r.deId !== eu) ?? null
}

/** Quantos recados da outra pessoa ainda não li. */
export function porLer(recados: Recado[], eu: string): number {
  return recados.filter((r) => r.deId !== eu && !r.lido).length
}
