import { lerIso, paraIso, type Dia } from './datas'

// Guardado só neste telemóvel. A partir da Etapa 3 passa para a base de dados partilhada.
const CHAVE = 'momos:marcos'

export interface Marcos {
  conhecemos: Dia
  namoro: Dia
}

export function carregarMarcos(): Marcos | null {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return null
    const dados: unknown = JSON.parse(bruto)
    if (typeof dados !== 'object' || dados === null) return null
    const { conhecemos, namoro } = dados as Record<string, unknown>
    if (typeof conhecemos !== 'string' || typeof namoro !== 'string') return null
    const c = lerIso(conhecemos)
    const n = lerIso(namoro)
    return c && n ? { conhecemos: c, namoro: n } : null
  } catch {
    // JSON estragado ou armazenamento indisponível: tratar como "sem dados"
    return null
  }
}

/** Devolve false se o telemóvel não deixou guardar (ex.: modo privado). */
export function guardarMarcos(marcos: Marcos): boolean {
  try {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({
        conhecemos: paraIso(marcos.conhecemos),
        namoro: paraIso(marcos.namoro),
      }),
    )
    return true
  } catch {
    return false
  }
}
