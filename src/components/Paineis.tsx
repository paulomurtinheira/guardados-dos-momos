import { useEffect, useRef, useState } from 'react'
import { chaveDoPainel, painelGuardado, type SeparadorId } from '../lib/navegacao'

export interface InfoPainel<T extends string> {
  id: T
  icone: string
  nome: string
}

interface BarraProps<T extends string> {
  paineis: ReadonlyArray<InfoPainel<T>>
  ativo: T
  aoEscolher: (id: T) => void
  rotulo: string
}

/** A barra para escolher o painel: uma fila de etiquetas que desliza para os lados. */
export function BarraPaineis<T extends string>({ paineis, ativo, aoEscolher, rotulo }: BarraProps<T>) {
  const barra = useRef<HTMLDivElement>(null)

  // Se o painel escolhido estiver fora do ecrã (a barra desliza), traz-o para o meio
  useEffect(() => {
    const el = barra.current
    const escolhido = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (el && escolhido) el.scrollLeft = escolhido.offsetLeft - (el.clientWidth - escolhido.offsetWidth) / 2
  }, [ativo])

  return (
    <div className="paineis" role="tablist" aria-label={rotulo} ref={barra}>
      {paineis.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={ativo === p.id}
          className="painel-botao"
          onClick={() => aoEscolher(p.id)}
        >
          <span aria-hidden="true">{p.icone}</span> {p.nome}
        </button>
      ))}
    </div>
  )
}

/**
 * O painel escolhido de um separador. Lembra-se da última escolha; `inicial` (quando o Início
 * leva direto a um painel) tem prioridade.
 */
export function usePainel<T extends string>(
  separador: SeparadorId,
  validos: readonly T[],
  inicial?: T,
): [T, (painel: T) => void] {
  const [painel, setPainel] = useState<T>(() => inicial ?? painelGuardado(localStorage, separador, validos))
  function escolher(novo: T) {
    setPainel(novo)
    try {
      localStorage.setItem(chaveDoPainel(separador), novo)
    } catch {
      // sem espaço ou modo privado: só não se lembra
    }
  }
  return [painel, escolher]
}
