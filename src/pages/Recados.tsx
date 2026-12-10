import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CaixaRecado } from '../components/CaixaRecado'
import { useRecados } from '../hooks/useRecados'
import type { Membro } from '../lib/casal'
import { maisRecentesPrimeiro } from '../lib/recados'
import { formatarMomento } from '../lib/texto'

interface RecadosProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  aoVoltar?: () => void
}

/** Todos os recados, dos dois, do mais recente para o mais antigo. */
export function Recados({ cliente, membros, eu, aoVoltar }: RecadosProps) {
  const [estado, acoes] = useRecados(cliente)
  const [erro, setErro] = useState<string | null>(null)
  const outro = membros.find((m) => m.id !== eu)

  const cabecalho = (
    <>
      {aoVoltar && (
        <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
          ← Voltar
        </button>
      )}
      <h1 className="pagina-titulo">Recados</h1>
      <p className="pagina-subtitulo">As mensagens que deixam um ao outro</p>
    </>
  )

  if (estado.tipo === 'a-carregar') return <section>{cabecalho}<p className="aviso">🤍 A carregar…</p></section>
  if (estado.tipo === 'erro') {
    return (
      <section>
        {cabecalho}
        <p className="mensagem-ecra">{estado.mensagem}</p>
        <button type="button" className="botao" onClick={() => void acoes.recarregar()}>
          Tentar outra vez
        </button>
      </section>
    )
  }

  const nomeDe = (id: string) => (id === eu ? 'Tu' : (membros.find((m) => m.id === id)?.nome ?? 'Alguém'))

  return (
    <section>
      {cabecalho}
      <CaixaRecado para={outro?.nome ?? null} aoEnviar={acoes.enviar} />

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {estado.recados.length === 0 ? (
        <div className="vazio">
          <span className="vazio-icone" aria-hidden="true">
            💌
          </span>
          <span>Ainda não há recados. Deixa o primeiro.</span>
        </div>
      ) : (
        <ul className="lista-presentes">
          {maisRecentesPrimeiro(estado.recados).map((r) => (
            <li key={r.id} className={`presente${r.deId === eu ? ' recado-meu' : ''}`}>
              <span className="date-detalhe">
                {nomeDe(r.deId)} · {formatarMomento(r.criadoEm)}
                {r.deId === eu && r.lido ? ' · lido 💗' : ''}
              </span>
              <p className="recado-texto">{r.texto}</p>
              {r.deId === eu && (
                <div className="presente-acoes">
                  <button
                    type="button"
                    className="chip"
                    onClick={async () => {
                      setErro(null)
                      setErro(await acoes.apagar(r))
                    }}
                  >
                    Apagar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
