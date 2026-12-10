import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CalendarioMemorias, type VistaCalendario } from '../components/CalendarioMemorias'
import { DetalheMemoria } from '../components/DetalheMemoria'
import { FormularioMemoria } from '../components/FormularioMemoria'
import { LivroMemorias } from '../components/LivroMemorias'
import type { Dia } from '../lib/datas'
import { useHoje } from '../hooks/useHoje'
import { useMemorias } from '../hooks/useMemorias'

type Ecra = { tipo: 'livro' } | { tipo: 'detalhe'; id: string } | { tipo: 'formulario'; id: string | null; dia?: Dia }

interface MemoriasProps {
  cliente: SupabaseClient
  casalId: string
}

export function Memorias({ cliente, casalId }: MemoriasProps) {
  const [estado, urls, acoes] = useMemorias(cliente, casalId)
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'livro' })
  const hoje = useHoje()
  const [vista, setVista] = useState<'lista' | 'calendario'>(
    () => (localStorage.getItem('guardados-memorias-vista') === 'calendario' ? 'calendario' : 'lista'),
  )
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

  return (
    <section>
      <h1 className="pagina-titulo">Memórias</h1>
      <p className="pagina-subtitulo">O livro dos nossos momentos, mês a mês</p>

      <button type="button" className="botao botao-novo" onClick={() => setEcra({ tipo: 'formulario', id: null })}>
        + Nova memória
      </button>

      <div className="alternar" role="group" aria-label="Como ver as memórias">
        {(['lista', 'calendario'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => {
              setVista(v)
              localStorage.setItem('guardados-memorias-vista', v)
            }}
          >
            {v === 'lista' ? 'Lista' : 'Calendário'}
          </button>
        ))}
      </div>

      {vista === 'lista' ? (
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
