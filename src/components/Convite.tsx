import { useState } from 'react'
import { formatarCodigo } from '../lib/casal'

/** Mostra o código enquanto o casal ainda só tem uma pessoa. */
export function Convite({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false)
  const formatado = formatarCodigo(codigo)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(formatado)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sem permissão para copiar: o código continua visível e pode ser selecionado à mão
    }
  }

  return (
    <div className="cartao convite">
      <span className="cartao-rotulo">💌 Falta a outra pessoa</span>
      <span className="cartao-detalhe">
        Pede-lhe que crie conta, escolha "Tenho um código" e escreva:
      </span>
      <span className="convite-codigo">{formatado}</span>
      <button type="button" className="botao-texto" onClick={copiar}>
        {copiado ? 'Copiado!' : 'Copiar código'}
      </button>
    </div>
  )
}
