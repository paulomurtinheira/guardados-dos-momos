import { TIERS, type Tier } from '../lib/tiers'

/** A etiqueta de uma tier (S a D). */
export function EtiquetaTier({ tier }: { tier: Tier }) {
  return <span className={`tier tier-${tier}`}>{tier}</span>
}

interface SeletorTierProps {
  valor: Tier | null
  aoEscolher: (tier: Tier) => void
  desativado?: boolean
}

/** Cinco botões, de S (o melhor) a D. */
export function SeletorTier({ valor, aoEscolher, desativado }: SeletorTierProps) {
  return (
    <div className="seletor-tier" role="group" aria-label="A tua tier">
      {TIERS.map((t) => (
        <button
          key={t}
          type="button"
          className={`tier tier-${t}`}
          aria-pressed={valor === t}
          disabled={desativado}
          onClick={() => aoEscolher(t)}
        >
          {t}
        </button>
      ))}
    </div>
  )
}
