import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { DetalheDate } from '../components/DetalheDate'
import { FormularioDate } from '../components/FormularioDate'
import { GrelhaFeitos, ListaProximos } from '../components/ListasDates'
import { TierList } from '../components/TierList'
import { useDates } from '../hooks/useDates'
import { useHoje } from '../hooks/useHoje'
import type { Membro } from '../lib/casal'
import { feitos, proximos, type DateCasal, type EstadoDate } from '../lib/dates'

type Vista = 'proximos' | 'todos' | 'tiers'

type Ecra =
  | { tipo: 'lista' }
  | { tipo: 'detalhe'; id: string }
  | { tipo: 'formulario'; id: string | null; estadoInicial?: EstadoDate }

interface DatesProps {
  cliente: SupabaseClient
  casalId: string
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
}

const VISTAS: Array<[Vista, string]> = [
  ['proximos', 'Próximos'],
  ['todos', 'Todos'],
  ['tiers', 'Tier list'],
]

export function Dates({ cliente, casalId, membros, eu }: DatesProps) {
  const [estado, urls, acoes] = useDates(cliente, casalId, eu)
  const [vista, setVista] = useState<Vista>('proximos')
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'lista' })
  const hoje = useHoje()

  if (estado.tipo === 'a-carregar') {
    return <p className="mensagem-ecra">🤍 A carregar…</p>
  }
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="mensagem-ecra">{estado.mensagem}</p>
        <button type="button" className="botao" onClick={() => void acoes.recarregar()}>
          Tentar outra vez
        </button>
      </>
    )
  }

  const { dates, tiers } = estado
  const aVoltar = () => setEcra({ tipo: 'lista' })
  const abrir = (d: DateCasal) => setEcra({ tipo: 'detalhe', id: d.id })
  const dateAberto = ecra.tipo === 'lista' ? null : (dates.find((d) => d.id === ecra.id) ?? null)

  // O date foi apagado (por exemplo, pela outra pessoa) enquanto estava aberto
  if (ecra.tipo !== 'lista' && ecra.id && !dateAberto) {
    setEcra({ tipo: 'lista' })
    return null
  }

  if (ecra.tipo === 'formulario') {
    return (
      <FormularioDate
        inicial={dateAberto}
        estadoInicial={ecra.estadoInicial}
        hoje={hoje}
        urlFoto={dateAberto?.foto ? urls[dateAberto.foto] : undefined}
        aoGuardar={async (dados, foto) => {
          const falha = await acoes.guardar(dados, foto, dateAberto ?? undefined)
          if (!falha) setEcra(dateAberto ? { tipo: 'detalhe', id: dateAberto.id } : { tipo: 'lista' })
          return falha
        }}
        aoApagar={
          dateAberto
            ? async () => {
                const falha = await acoes.apagar(dateAberto)
                if (!falha) aVoltar()
                return falha
              }
            : undefined
        }
        aoCancelar={() => setEcra(dateAberto ? { tipo: 'detalhe', id: dateAberto.id } : { tipo: 'lista' })}
      />
    )
  }

  if (ecra.tipo === 'detalhe' && dateAberto) {
    return (
      <DetalheDate
        date={dateAberto}
        urlFoto={dateAberto.foto ? urls[dateAberto.foto] : undefined}
        membros={membros}
        eu={eu}
        tiers={tiers[dateAberto.id] ?? {}}
        hoje={hoje}
        aoDefinirTier={(tier) => acoes.definirTier(dateAberto.id, tier)}
        aoEditar={() => setEcra({ tipo: 'formulario', id: dateAberto.id })}
        aoMarcarFeito={() => setEcra({ tipo: 'formulario', id: dateAberto.id, estadoInicial: 'feito' })}
        aoVoltar={aVoltar}
      />
    )
  }

  const lista = feitos(dates)
  return (
    <section>
      <h1 className="pagina-titulo">Dates</h1>
      <p className="pagina-subtitulo">Próximos, tier list e todos os que já fizemos</p>

      <div className="alternar" role="tablist" aria-label="Ver">
        {VISTAS.map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={vista === valor}
            onClick={() => setVista(valor)}
          >
            {rotulo}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="botao botao-novo"
        onClick={() => setEcra({ tipo: 'formulario', id: null, estadoInicial: vista === 'todos' ? 'feito' : undefined })}
      >
        + Novo date
      </button>

      {vista === 'proximos' && <ListaProximos dates={proximos(dates)} urls={urls} aoAbrir={abrir} hoje={hoje} />}
      {vista === 'todos' && <GrelhaFeitos dates={lista} urls={urls} tiers={tiers} aoAbrir={abrir} />}
      {vista === 'tiers' && <TierList dates={lista} tiers={tiers} membros={membros} eu={eu} aoAbrir={abrir} />}
    </section>
  )
}
