// O código do casal e o nome ficam guardados no telemóvel. Se a sessão anónima se perder
// (o iPhone pode fechar a app a meio de a renovar), a app entra outra vez sozinha com estes dois
// dados em vez de pedir o código.

export interface CasalLembrado {
  codigo: string
  nome: string
}

export const CHAVE_CASAL = 'guardados-casal'

/** O mínimo de `localStorage` de que isto precisa (facilita os testes). */
export interface Armazem {
  getItem: (chave: string) => string | null
  setItem: (chave: string, valor: string) => void
  removeItem: (chave: string) => void
}

export function lembrarCasal(armazem: Armazem, casal: CasalLembrado): void {
  const codigo = casal.codigo.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  const nome = casal.nome.trim()
  if (!codigo || !nome) return
  try {
    armazem.setItem(CHAVE_CASAL, JSON.stringify({ codigo, nome }))
  } catch {
    // sem espaço ou modo privado: a app continua a funcionar, só não se lembra
  }
}

export function lerCasalLembrado(armazem: Armazem): CasalLembrado | null {
  try {
    const texto = armazem.getItem(CHAVE_CASAL)
    if (!texto) return null
    const valor: unknown = JSON.parse(texto)
    if (typeof valor !== 'object' || valor === null) return null
    const { codigo, nome } = valor as Partial<CasalLembrado>
    if (typeof codigo !== 'string' || typeof nome !== 'string') return null
    return codigo && nome.trim() ? { codigo, nome } : null
  } catch {
    return null
  }
}

export function esquecerCasal(armazem: Armazem): void {
  try {
    armazem.removeItem(CHAVE_CASAL)
  } catch {
    // nada a fazer
  }
}
