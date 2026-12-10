import { useState } from 'react'
import { compararDias, type Dia } from '../lib/datas'
import type { DateCasal } from '../lib/dates'
import type { Membro } from '../lib/casal'
import { formatarData } from '../lib/texto'
import { mediaTier, type Tier } from '../lib/tiers'
import { Foto } from './Foto'
import { EtiquetaTier, SeletorTier } from './SeletorTier'

interface DetalheDateProps {
  date: DateCasal
  urlFoto?: string
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  /** pessoa id -> tier que deu a este date */
  tiers: Record<string, Tier>
  hoje: Dia
  aoDefinirTier: (tier: Tier) => Promise<string | null>
  aoEditar: () => void
  /** Abre o formulário já em "Já fizemos". */
  aoMarcarFeito: () => void
  aoVoltar: () => void
}

export function DetalheDate({
  date,
  urlFoto,
  membros,
  eu,
  tiers,
  hoje,
  aoDefinirTier,
  aoEditar,
  aoMarcarFeito,
  aoVoltar,
}: DetalheDateProps) {
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)

  async function escolher(tier: Tier) {
    setErro(null)
    setAGuardar(true)
    setErro(await aoDefinirTier(tier))
    setAGuardar(false)
  }

  const media = mediaTier(Object.values(tiers))
  const jaPassou = date.estado === 'marcado' && date.quando && compararDias(date.quando, hoje) < 0
  const quando = date.quando ? formatarData(date.quando) : null

  return (
    <section>
      <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
        ← Voltar
      </button>

      <h1 className="pagina-titulo">{date.titulo}</h1>
      <p className="pagina-subtitulo">
        {[date.local, quando && (date.estado === 'marcado' ? `Marcado para ${quando}` : quando)]
          .filter(Boolean)
          .join(' · ') || (date.estado === 'ideia' ? 'Ainda é só uma ideia' : '')}
      </p>

      {(date.foto || date.estado === 'feito') && (
        <Foto url={urlFoto} titulo={date.titulo} className="foto-grande" />
      )}

      {date.nota && <p className="nota-texto">{date.nota}</p>}

      {jaPassou && <p className="aviso">Esse dia já passou. Já fizeram este date?</p>}

      {date.estado !== 'feito' && (
        <button type="button" className="botao" onClick={aoMarcarFeito}>
          Já fizemos 🎉
        </button>
      )}

      {date.estado === 'feito' && (
        <div className="cartao">
          <span className="cartao-rotulo">As tiers</span>
          {media && (
            <span className="cartao-detalhe">
              Juntos: <EtiquetaTier tier={media} />
            </span>
          )}
          {membros.map((m) => {
            const eEu = m.id === eu
            return (
              <div key={m.id} className="tier-pessoa">
                <span>{eEu ? `${m.nome} (tu)` : m.nome}</span>
                {eEu ? (
                  <SeletorTier valor={tiers[m.id] ?? null} aoEscolher={escolher} desativado={aGuardar} />
                ) : tiers[m.id] ? (
                  <EtiquetaTier tier={tiers[m.id]} />
                ) : (
                  <span className="cartao-detalhe">ainda não escolheu</span>
                )}
              </div>
            )
          })}
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
        </div>
      )}

      <button type="button" className="botao-texto" onClick={aoEditar}>
        Editar
      </button>
    </section>
  )
}
