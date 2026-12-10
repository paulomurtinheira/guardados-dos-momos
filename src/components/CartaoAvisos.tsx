import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { usePush } from '../hooks/usePush'

interface CartaoAvisosProps {
  cliente: SupabaseClient
}

/** Nas Definições: ligar e desligar os avisos neste telemóvel. */
export function CartaoAvisos({ cliente }: CartaoAvisosProps) {
  const [estado, acoes] = usePush(cliente)
  const [erro, setErro] = useState<string | null>(null)
  const [aTrabalhar, setATrabalhar] = useState(false)

  async function correr(acao: () => Promise<string | null>) {
    setErro(null)
    setATrabalhar(true)
    setErro(await acao())
    setATrabalhar(false)
  }

  if (estado.tipo === 'a-verificar') return null

  return (
    <div className="cartao avisos">
      <span className="cartao-rotulo">🔔 Avisos</span>

      {estado.tipo === 'nao-suportado' && (
        <span className="cartao-detalhe">Este telemóvel ou navegador não suporta avisos.</span>
      )}

      {estado.tipo === 'instalar-primeiro' && (
        <span className="cartao-detalhe">
          No iPhone os avisos só funcionam com a app instalada: no Safari, toca em Partilhar → “Adicionar ao
          ecrã principal”. Depois abre a app pelo ícone e volta aqui.
        </span>
      )}

      {estado.tipo === 'bloqueado' && (
        <span className="cartao-detalhe">
          Os avisos estão bloqueados. Ativa-os nas definições do telemóvel (Notificações → Momos) e volta aqui.
        </span>
      )}

      {estado.tipo === 'desligado' && (
        <>
          <span className="cartao-detalhe">
            Recebe um aviso quando a outra pessoa te deixa um recado, no dia de um date e nos mesversários.
          </span>
          <button type="button" className="botao" disabled={aTrabalhar} onClick={() => void correr(acoes.ligar)}>
            Ligar avisos
          </button>
        </>
      )}

      {estado.tipo === 'ligado' && (
        <>
          <span className="cartao-detalhe">
            Avisos ligados neste telemóvel: recados, dates marcados para o dia e mesversários.
          </span>
          <button
            type="button"
            className="chip"
            aria-pressed={estado.novidades}
            disabled={aTrabalhar}
            onClick={() => void correr(() => acoes.mudarNovidades(!estado.novidades))}
          >
            {estado.novidades ? '✓ ' : ''}Novidades (memórias, dates, presentes e notas novos)
          </button>
          <button type="button" className="botao-texto" disabled={aTrabalhar} onClick={() => void correr(acoes.desligar)}>
            Desligar avisos
          </button>
        </>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
