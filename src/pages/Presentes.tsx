import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { FormularioPresente } from '../components/FormularioPresente'
import { ListaPresentes } from '../components/ListaPresentes'
import { usePresentes } from '../hooks/usePresentes'
import type { Membro } from '../lib/casal'
import { listaDe } from '../lib/presentes'

type Ecra = { tipo: 'lista' } | { tipo: 'formulario'; id: string | null }

interface PresentesProps {
  cliente: SupabaseClient
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
}

export function Presentes({ cliente, membros, eu }: PresentesProps) {
  const [estado, acoes] = usePresentes(cliente)
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'lista' })
  const [verOutro, setVerOutro] = useState(false)
  const [verRecebidos, setVerRecebidos] = useState(false)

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
  if (!eu) return <p className="mensagem-ecra">🤍 A carregar…</p>

  const { presentes, reservados } = estado
  const outro = membros.find((m) => m.id !== eu) ?? null
  // Sem a outra pessoa ainda no casal, só há a minha lista
  const aVerOutro = verOutro && outro !== null
  const dono = aVerOutro ? outro.id : eu
  const { por_receber, recebidos } = listaDe(presentes, dono)

  if (ecra.tipo === 'formulario') {
    const atual = ecra.id ? (presentes.find((p) => p.id === ecra.id) ?? null) : null
    return (
      <FormularioPresente
        inicial={atual}
        aoGuardar={async (dados) => {
          const falha = await acoes.guardar(dados, atual ?? undefined)
          if (!falha) setEcra({ tipo: 'lista' })
          return falha
        }}
        aoApagar={
          atual
            ? async () => {
                const falha = await acoes.apagar(atual)
                if (!falha) setEcra({ tipo: 'lista' })
                return falha
              }
            : undefined
        }
        aoCancelar={() => setEcra({ tipo: 'lista' })}
      />
    )
  }

  const propsLista = {
    reservados,
    aoEditar: (p: { id: string }) => setEcra({ tipo: 'formulario', id: p.id }),
    aoMarcarRecebido: acoes.marcarRecebido,
    aoReservar: acoes.reservar,
  }

  return (
    <section>
      <h1 className="pagina-titulo">Presentes</h1>
      <p className="pagina-subtitulo">O que gostávamos de receber</p>

      <div className="alternar" role="tablist" aria-label="Que lista ver?">
        <button type="button" role="tab" aria-selected={!aVerOutro} onClick={() => setVerOutro(false)}>
          A minha
        </button>
        {outro && (
          <button type="button" role="tab" aria-selected={aVerOutro} onClick={() => setVerOutro(true)}>
            De {outro.nome}
          </button>
        )}
      </div>

      {aVerOutro ? (
        <p className="aviso nota-segredo">
          Quando escolhes “Vou oferecer”, {outro.nome} não vê nada. Fica a surpresa 🤫
        </p>
      ) : (
        <>
          <button type="button" className="botao botao-novo" onClick={() => setEcra({ tipo: 'formulario', id: null })}>
            + Novo presente
          </button>
          <p className="aviso nota-segredo">
            {outro
              ? `${outro.nome} vê esta lista e pode escolher o que oferecer, mas tu não vês o quê. Fica a surpresa 🤫`
              : 'Quando a outra pessoa entrar, vai ver esta lista e vocês veem a dela.'}
          </p>
        </>
      )}

      <ListaPresentes
        presentes={por_receber}
        meus={!aVerOutro}
        vazio={
          aVerOutro
            ? `${outro.nome} ainda não pôs nada na lista.`
            : 'Ainda não puseste nada. Acrescenta o que gostavas de receber.'
        }
        {...propsLista}
      />

      {recebidos.length > 0 && (
        <>
          <button type="button" className="botao-texto" onClick={() => setVerRecebidos(!verRecebidos)}>
            {verRecebidos ? 'Esconder' : 'Ver'} os já recebidos ({recebidos.length})
          </button>
          {verRecebidos && <ListaPresentes presentes={recebidos} meus={!aVerOutro} vazio="" {...propsLista} />}
        </>
      )}
    </section>
  )
}
