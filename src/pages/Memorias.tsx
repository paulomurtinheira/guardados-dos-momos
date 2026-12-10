import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { BarraPaineis, usePainel, type InfoPainel } from '../components/Paineis'
import { CalendarioMemorias, type VistaCalendario } from '../components/CalendarioMemorias'
import { DetalheMemoria } from '../components/DetalheMemoria'
import { FormularioMemoria } from '../components/FormularioMemoria'
import { LivroMemorias } from '../components/LivroMemorias'
import type { Dia } from '../lib/datas'
import { useHoje } from '../hooks/useHoje'
import { useMemorias } from '../hooks/useMemorias'
import type { Casal } from '../lib/casal'
import { PAINEIS_MEMORIAS, type PainelMemorias } from '../lib/navegacao'
import { Album } from './Album'
import { Balanco } from './Balanco'

type Ecra = { tipo: 'livro' } | { tipo: 'detalhe'; id: string } | { tipo: 'formulario'; id: string | null; dia?: Dia }

const PAINEIS: Array<InfoPainel<PainelMemorias>> = [
  { id: 'lista', icone: '📖', nome: 'Livro' },
  { id: 'calendario', icone: '🗓️', nome: 'Calendário' },
  { id: 'album', icone: '📷', nome: 'Álbum' },
  { id: 'ano', icone: '🏆', nome: 'O nosso ano' },
]

interface MemoriasProps {
  cliente: SupabaseClient
  casal: Casal
  eu: string | null
  painelInicial?: PainelMemorias
}

export function Memorias({ cliente, casal, eu, painelInicial }: MemoriasProps) {
  const [estado, urls, acoes] = useMemorias(cliente, casal.id)
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'livro' })
  const hoje = useHoje()
  const [painel, escolherPainel] = usePainel('memorias', PAINEIS_MEMORIAS, painelInicial)
  const [calendario, setCalendario] = useState<VistaCalendario | null>(null)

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

  const { memorias } = estado
  const aberta = ecra.tipo === 'livro' || ecra.id === null ? null : (memorias.find((m) => m.id === ecra.id) ?? null)

  // A memória foi apagada (por exemplo, pela outra pessoa) enquanto estava aberta
  if (ecra.tipo !== 'livro' && ecra.id && !aberta) {
    setEcra({ tipo: 'livro' })
    return null
  }

  if (ecra.tipo === 'formulario') {
    return (
      <FormularioMemoria
        inicial={aberta}
        hoje={hoje}
        diaInicial={ecra.dia}
        urls={urls}
        aoGuardar={async (dados, novas, removidas) => {
          const falha = await acoes.guardar(dados, novas, removidas, aberta ?? undefined)
          if (!falha) setEcra(aberta ? { tipo: 'detalhe', id: aberta.id } : { tipo: 'livro' })
          return falha
        }}
        aoApagar={
          aberta
            ? async () => {
                const falha = await acoes.apagar(aberta)
                if (!falha) setEcra({ tipo: 'livro' })
                return falha
              }
            : undefined
        }
        aoCancelar={() => setEcra(aberta ? { tipo: 'detalhe', id: aberta.id } : { tipo: 'livro' })}
      />
    )
  }

  if (ecra.tipo === 'detalhe' && aberta) {
    return (
      <DetalheMemoria
        memoria={aberta}
        urls={urls}
        aoEditar={() => setEcra({ tipo: 'formulario', id: aberta.id })}
        aoVoltar={() => setEcra({ tipo: 'livro' })}
      />
    )
  }

  const barra = <BarraPaineis paineis={PAINEIS} ativo={painel} aoEscolher={escolherPainel} rotulo="Memórias" />

  if (painel === 'album') {
    return (
      <>
        {barra}
        <Album cliente={cliente} casalId={casal.id} />
      </>
    )
  }
  if (painel === 'ano') {
    return (
      <>
        {barra}
        <Balanco cliente={cliente} casal={casal} eu={eu} />
      </>
    )
  }

  return (
    <section>
      {barra}
      <h1 className="pagina-titulo">Memórias</h1>
      <p className="pagina-subtitulo">O livro dos nossos momentos, mês a mês</p>

      <button type="button" className="botao botao-novo" onClick={() => setEcra({ tipo: 'formulario', id: null })}>
        + Nova memória
      </button>

      {painel === 'lista' ? (
        <LivroMemorias memorias={memorias} urls={urls} aoAbrir={(m) => setEcra({ tipo: 'detalhe', id: m.id })} />
      ) : (
        <CalendarioMemorias
          memorias={memorias}
          urls={urls}
          hoje={hoje}
          vista={calendario ?? { ano: hoje.ano, mes: hoje.mes, dia: null }}
          aoMudarVista={setCalendario}
          aoAbrir={(m) => setEcra({ tipo: 'detalhe', id: m.id })}
          aoCriarNoDia={(dia) => setEcra({ tipo: 'formulario', id: null, dia })}
        />
      )}
    </section>
  )
}
