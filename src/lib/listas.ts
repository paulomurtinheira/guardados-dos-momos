export interface ItemLista {
  id: string
  texto: string
  feito: boolean
  criadoEm: string
}

export interface Lista {
  id: string
  titulo: string
  criadoEm: string
  itens: ItemLista[]
}

/** Linhas das tabelas `listas` e `lista_itens` tal como chegam da base de dados. */
export interface LinhaLista {
  id: string
  titulo: string
  criado_em: string
}

export interface LinhaItem {
  id: string
  lista_id: string
  texto: string
  feito: boolean
  criado_em: string
}

/** Cada lista com os seus itens: por fazer primeiro (pela ordem em que foram escritos), riscados no fim. */
export function listasDasLinhas(listas: LinhaLista[], itens: LinhaItem[]): Lista[] {
  const porLista = new Map<string, ItemLista[]>()
  for (const i of itens) {
    const lista = porLista.get(i.lista_id) ?? []
    lista.push({ id: i.id, texto: i.texto, feito: i.feito, criadoEm: i.criado_em })
    porLista.set(i.lista_id, lista)
  }
  return listas
    .map((l) => ({
      id: l.id,
      titulo: l.titulo,
      criadoEm: l.criado_em,
      itens: ordenarItens(porLista.get(l.id) ?? []),
    }))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
}

export function ordenarItens(itens: ItemLista[]): ItemLista[] {
  return [...itens].sort(
    (a, b) => Number(a.feito) - Number(b.feito) || a.criadoEm.localeCompare(b.criadoEm),
  )
}

/** "3 de 5" */
export function progresso(lista: Lista): { feitos: number; total: number } {
  return { feitos: lista.itens.filter((i) => i.feito).length, total: lista.itens.length }
}

export const MAX_TITULO_LISTA = 60
export const MAX_ITEM = 120

/** Devolve a mensagem do problema, ou null se está tudo bem. */
export function validarTituloLista(titulo: string): string | null {
  if (titulo.trim() === '') return 'Dá um nome à lista.'
  if (titulo.trim().length > MAX_TITULO_LISTA) return `No máximo ${MAX_TITULO_LISTA} letras.`
  return null
}

export function validarItem(texto: string): string | null {
  if (texto.trim() === '') return 'Escreve o que querem acrescentar.'
  if (texto.trim().length > MAX_ITEM) return `No máximo ${MAX_ITEM} letras.`
  return null
}
