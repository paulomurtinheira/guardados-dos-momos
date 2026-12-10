import { useState } from 'react'
import type { Membro } from '../lib/casal'
import type { DateCasal } from '../lib/dates'
import { mediaTier, TIERS, type Tier } from '../lib/tiers'
import { EtiquetaTier } from './SeletorTier'

interface TierListProps {
  /** Só os dates que já fizeram. */
  dates: DateCasal[]
  tiers: Record<string, Record<string, Tier>>
  membros: Membro[]
  eu: string | null
  aoAbrir: (date: DateCasal) => void
}

type Vista = 'media' | string // string = id de uma pessoa

/** S, A, B, C e D com os dates de cada uma. Vê-se a média, ou a tier de cada pessoa. */
export function TierList({ dates, tiers, membros, eu, aoAbrir }: TierListProps) {
  const [vista, setVista] = useState<Vista>('media')

  if (dates.length === 0) {
    return (
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          🏆
        </span>
        <span>Quando tiverem dates feitos, é aqui que os põem em S, A, B, C e D.</span>
      </div>
    )
  }

  const tierDe = (d: DateCasal): Tier | null =>
    vista === 'media' ? mediaTier(Object.values(tiers[d.id] ?? {})) : (tiers[d.id]?.[vista] ?? null)

  const porTier = new Map<Tier, DateCasal[]>(TIERS.map((t) => [t, []]))
  const semTier: DateCasal[] = []
  for (const d of dates) {
    const t = tierDe(d)
    if (t) porTier.get(t)!.push(d)
    else semTier.push(d)
  }

  return (
    <>
      <div className="alternar" role="tablist" aria-label="Que tiers ver?">
        <button type="button" role="tab" aria-selected={vista === 'media'} onClick={() => setVista('media')}>
          Juntos
        </button>
        {membros.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={vista === m.id}
            onClick={() => setVista(m.id)}
          >
            {m.id === eu ? 'Eu' : m.nome}
          </button>
        ))}
      </div>

      <div className="tier-lista">
        {TIERS.map((t) => (
          <div key={t} className="tier-linha">
            <EtiquetaTier tier={t} />
            <div className="tier-dates">
              {porTier.get(t)!.map((d) => (
                <button key={d.id} type="button" className="chip" onClick={() => aoAbrir(d)}>
                  {d.titulo}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {semTier.length > 0 && (
        <div className="cartao">
          <span className="cartao-rotulo">
            {vista === 'media' ? 'Ainda sem tier' : vista === eu ? 'Ainda não escolheste' : 'Ainda sem tier desta pessoa'}
          </span>
          <div className="tier-dates">
            {semTier.map((d) => (
              <button key={d.id} type="button" className="chip" onClick={() => aoAbrir(d)}>
                {d.titulo}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
