import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { useRecados } from '../hooks/useRecados'
import type { Membro } from '../lib/casal'
import { ultimoRecebido } from '../lib/recados'
import { formatarMomento } from '../lib/texto'
import { CaixaRecado } from './CaixaRecado'

interface CartaoRecadoProps {
  cliente: SupabaseClient
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
}

/** No Início: o último recado da outra pessoa e uma caixa para responder. */
export function CartaoRecado({ cliente, membros, eu }: CartaoRecadoProps) {
  const [estado, acoes] = useRecados(cliente)
  const [erro, setErro] = useState<string | null>(null)
  const outro = membros.find((m) => m.id !== eu)

  // Mesmo sem a outra pessoa no casal já se pode deixar recados: ficam à espera dela
  if (!eu || estado.tipo !== 'pronto') return null

  const recebido = ultimoRecebido(estado.recados, eu)

  async function lido() {
    if (!recebido) return
    setErro(null)
    setErro(await acoes.marcarLido(recebido))
  }

  return (
    <>
      {recebido && (
        <div className={`cartao recado${recebido.lido ? '' : ' recado-novo'}`}>
          <span className="cartao-rotulo">
            💌 {recebido.lido ? 'Último recado' : 'Recado novo'} de {outro?.nome ?? 'alguém'} · {formatarMomento(recebido.criadoEm)}
          </span>
          <p className="recado-texto">{recebido.texto}</p>
          {!recebido.lido && (
            <button type="button" className="chip" onClick={lido}>
              Li 💗
            </button>
          )}
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
        </div>
      )}
      <CaixaRecado para={outro?.nome ?? null} aoEnviar={acoes.enviar} />
    </>
  )
}
