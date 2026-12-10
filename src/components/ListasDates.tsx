import { compararDias, type Dia } from '../lib/datas'
import type { DateCasal } from '../lib/dates'
import { formatarData } from '../lib/texto'
import { mediaTier, type Tier } from '../lib/tiers'
import { Foto } from './Foto'
import { EtiquetaTier } from './SeletorTier'

interface ListaProps {
  dates: DateCasal[]
  urls: Record<string, string>
  aoAbrir: (date: DateCasal) => void
}

/** Ideias e dates marcados. */
export function ListaProximos({ dates, urls, aoAbrir, hoje }: ListaProps & { hoje: Dia }) {
  if (dates.length === 0) {
    return (
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          🌷
        </span>
        <span>Ainda não há planos. Acrescenta uma ideia de date com o botão acima.</span>
      </div>
    )
  }

  return (
    <ul className="lista-dates">
      {dates.map((d) => {
        const jaPassou = d.estado === 'marcado' && d.quando && compararDias(d.quando, hoje) < 0
        return (
          <li key={d.id}>
            <button type="button" className="date-cartao" onClick={() => aoAbrir(d)}>
              <Foto url={d.foto ? urls[d.foto] : undefined} titulo={d.titulo} className="foto-pequena" />
              <span className="date-texto">
                <span className="date-titulo">{d.titulo}</span>
                <span className="date-detalhe">
                  {d.estado === 'marcado' && d.quando
                    ? `${formatarData(d.quando)}${jaPassou ? ' · já passou' : ''}`
                    : 'Ideia'}
                  {d.local ? ` · ${d.local}` : ''}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Os que já fizeram, com foto e a tier dos dois. */
export function GrelhaFeitos({
  dates,
  urls,
  tiers,
  aoAbrir,
}: ListaProps & { tiers: Record<string, Record<string, Tier>> }) {
  if (dates.length === 0) {
    return (
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          📸
        </span>
        <span>Os dates que já fizeram aparecem aqui, com uma foto de cada.</span>
      </div>
    )
  }

  return (
    <ul className="grelha-dates">
      {dates.map((d) => {
        const media = mediaTier(Object.values(tiers[d.id] ?? {}))
        return (
          <li key={d.id}>
            <button type="button" className="date-quadro" onClick={() => aoAbrir(d)}>
              <Foto url={d.foto ? urls[d.foto] : undefined} titulo={d.titulo} className="foto-quadro" />
              {media && (
                <span className="quadro-tier">
                  <EtiquetaTier tier={media} />
                </span>
              )}
              <span className="date-titulo">{d.titulo}</span>
              {d.quando && <span className="date-detalhe">{formatarData(d.quando)}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
