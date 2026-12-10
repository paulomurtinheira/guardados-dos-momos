import { useState } from 'react'
import {
  aplicarTema,
  guardarPreferencia,
  lerPreferencia,
  type Preferencia,
} from '../lib/tema'

const OPCOES: Array<[Preferencia, string]> = [
  ['auto', '🌗 Auto'],
  ['claro', '☀️ Claro'],
  ['escuro', '🌙 Escuro'],
]

/** Escolher entre claro, escuro ou o que o telemóvel estiver a usar. Vale só neste telemóvel. */
export function CartaoTema() {
  const [preferencia, setPreferencia] = useState<Preferencia>(() => lerPreferencia(localStorage))

  function escolher(nova: Preferencia) {
    setPreferencia(nova)
    guardarPreferencia(localStorage, nova)
    aplicarTema(nova)
  }

  return (
    <div className="cartao tema">
      <span className="cartao-rotulo">🎨 Aspeto</span>
      <div className="alternar" role="radiogroup" aria-label="Aspeto da app">
        {OPCOES.map(([id, nome]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={preferencia === id}
            onClick={() => escolher(id)}
          >
            {nome}
          </button>
        ))}
      </div>
    </div>
  )
}
