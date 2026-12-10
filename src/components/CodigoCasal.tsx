import { useState } from 'react'
import { formatarCodigo } from '../lib/casal'

/** O código do casal, grande, com botões para o copiar e o partilhar (notas, mensagens...). */
export function CodigoCasal({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false)
  const formatado = formatarCodigo(codigo)
  const podePartilhar = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copiar() {
    try {
      await navigator.clipboard.writeText(formatado)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sem permissão para copiar: o código continua visível e pode ser selecionado à mão
    }
  }

  async function partilhar() {
    try {
      await navigator.share({ text: `O código do nosso cantinho (Guardados dos Momos): ${formatado}` })
    } catch {
      // Partilha cancelada
    }
  }

  return (
    <>
      <span className="convite-codigo">{formatado}</span>
      <div className="acoes-codigo">
        <button type="button" className="botao-texto" onClick={copiar}>
          {copiado ? 'Copiado!' : 'Copiar código'}
        </button>
        {podePartilhar && (
          <button type="button" className="botao-texto" onClick={partilhar}>
            Partilhar
          </button>
        )}
      </div>
    </>
  )
}
