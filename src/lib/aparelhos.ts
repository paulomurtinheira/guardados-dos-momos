// Os aparelhos (telemóveis, computadores) onde a pessoa entrou, e o perfil de cada um.

export interface Aparelho {
  id: string
  /** Como o aparelho se chama; null enquanto não se registou. */
  nome: string | null
  /** A última vez que abriu a app (ISO). */
  vistoEm: string
  criadoEm: string
  /** É o aparelho que está a ser usado agora. */
  este: boolean
}

/** Linha devolvida por `meus_aparelhos()`. */
export interface LinhaAparelho {
  id: string
  nome: string | null
  visto_em: string
  criado_em: string
  este: boolean
}

export function aparelhoDaLinha(l: LinhaAparelho): Aparelho {
  return { id: l.id, nome: l.nome, vistoEm: l.visto_em, criadoEm: l.criado_em, este: l.este }
}

/** Um nome simples a partir do navegador, por exemplo "iPhone (app instalada)". */
export function nomeDoAparelho(userAgent: string, instalada: boolean): string {
  const ua = userAgent.toLowerCase()
  let base = 'Aparelho'
  if (ua.includes('iphone')) base = 'iPhone'
  else if (ua.includes('ipad')) base = 'iPad'
  else if (ua.includes('android')) base = ua.includes('mobile') ? 'Telemóvel Android' : 'Tablet Android'
  else if (ua.includes('windows')) base = 'Computador Windows'
  else if (ua.includes('mac os') || ua.includes('macintosh')) base = 'Mac'
  else if (ua.includes('linux')) base = 'Computador Linux'
  return `${base} (${instalada ? 'app instalada' : 'navegador'})`
}

/** "agora mesmo", "há 5 min", "há 3 h", "há 2 dias". */
export function descreverVisto(iso: string, agora: Date = new Date()): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const minutos = Math.floor((agora.getTime() - t) / 60_000)
  if (minutos < 2) return 'agora mesmo'
  if (minutos < 60) return `há ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `há ${horas} h`
  const dias = Math.floor(horas / 24)
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`
}

export const MAX_NOME = 40

/** Devolve a mensagem do problema, ou null se o nome serve (pessoa ou aparelho). */
export function validarNome(nome: string): string | null {
  const limpo = nome.trim()
  if (limpo === '') return 'Escreve um nome.'
  if (limpo.length > MAX_NOME) return `O nome pode ter no máximo ${MAX_NOME} letras.`
  return null
}

/** Os emojis que se podem escolher para o perfil. */
export const AVATARES = ['🐻', '🐰', '🦊', '🐱', '🐶', '🐼', '🐨', '🦄', '🐸', '🐥', '🌸', '⭐'] as const
