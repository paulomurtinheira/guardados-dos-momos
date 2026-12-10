/** Os separadores da barra de baixo. */
export type SeparadorId = 'inicio' | 'memorias' | 'dates' | 'nos' | 'organizar'

/** Os painéis de cada categoria (escolhem-se numa barra no topo do separador). */
export const PAINEIS_MEMORIAS = ['lista', 'calendario', 'album', 'ano'] as const
export const PAINEIS_NOS = ['recados', 'pergunta', 'humor', 'cartas'] as const
export const PAINEIS_ORGANIZAR = ['presentes', 'listas', 'notas', 'desejos', 'contagens', 'cofre'] as const

export type PainelMemorias = (typeof PAINEIS_MEMORIAS)[number]
export type PainelNos = (typeof PAINEIS_NOS)[number]
export type PainelOrganizar = (typeof PAINEIS_ORGANIZAR)[number]

/** Para onde o Início leva (um separador e, se houver, um painel). */
export type Destino =
  | { separador: 'nos'; painel: PainelNos }
  | { separador: 'organizar'; painel: PainelOrganizar }
  | { separador: 'memorias'; painel: PainelMemorias }

export function chaveDoPainel(separador: SeparadorId): string {
  return `guardados-painel-${separador}`
}

/** O painel guardado (ou o primeiro, se não houver ou já não existir). */
export function painelGuardado<T extends string>(
  armazem: Pick<Storage, 'getItem'>,
  separador: SeparadorId,
  validos: readonly T[],
): T {
  try {
    const valor = armazem.getItem(chaveDoPainel(separador))
    const encontrado = validos.find((v) => v === valor)
    if (encontrado) return encontrado
  } catch {
    // sem acesso ao armazenamento: o primeiro painel serve
  }
  return validos[0]
}
