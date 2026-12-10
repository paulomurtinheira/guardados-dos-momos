export const TIERS = ['S', 'A', 'B', 'C', 'D'] as const
export type Tier = (typeof TIERS)[number]

const VALOR: Record<Tier, number> = { S: 5, A: 4, B: 3, C: 2, D: 1 }

export function ehTier(texto: string): texto is Tier {
  return (TIERS as readonly string[]).includes(texto)
}

/**
 * A tier dos dois juntos: a média, arredondada ao valor mais próximo.
 * Quando fica a meio (S e A, por exemplo) sobe para a melhor. Sem tiers, não há média.
 */
export function mediaTier(tiers: Tier[]): Tier | null {
  if (tiers.length === 0) return null
  const media = tiers.reduce((soma, t) => soma + VALOR[t], 0) / tiers.length
  const arredondado = Math.round(media)
  return TIERS.find((t) => VALOR[t] === arredondado) ?? null
}
