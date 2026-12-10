import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { DetalheMemoria } from '../components/DetalheMemoria'
import { FormularioMemoria } from '../components/FormularioMemoria'
import { LivroMemorias } from '../components/LivroMemorias'
import { useHoje } from '../hooks/useHoje'
import { useMemorias } from '../hooks/useMemorias'

type Ecra = { tipo: 'livro' } | { tipo: 'detalhe'; id: string } | { tipo: 'formulario'; id: string | null }

interface MemoriasProps {
  cliente: SupabaseClient
  casalId: string
}

export function Memorias({ cliente, casalId }: MemoriasProps) {
  const [estado, urls, acoes] = useMemorias(cliente, casalId)
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'livro' })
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

      <LivroMemorias memorias={memorias} urls={urls} aoAbrir={(m) => setEcra({ tipo: 'detalhe', id: m.id })} />
    </section>
  )
}
