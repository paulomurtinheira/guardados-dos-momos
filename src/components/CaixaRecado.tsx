import { useState, type FormEvent } from 'react'
import { MAX_RECADO } from '../lib/recados'

interface CaixaRecadoProps {
  /** Para quem é; null se a outra pessoa ainda não entrou no casal. */
  para: string | null
  /** Devolve uma mensagem de erro, ou null se enviou. */
  aoEnviar: (texto: string) => Promise<string | null>
}

/** Uma caixa para deixar um recado curto. */
export function CaixaRecado({ para, aoEnviar }: CaixaRecadoProps) {
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    setEnviado(false)
    setErro(null)
    setAEnviar(true)
    const falha = await aoEnviar(texto)
    setAEnviar(false)
    if (falha) return setErro(falha)
    setTexto('')
    setEnviado(true)
  }

  return (
    <form className="formulario caixa-recado" onSubmit={submeter}>
      <label className="campo">
        <span>{para ? `Deixar um recado para ${para}` : 'Deixar um recado'}</span>
        <textarea
          rows={2}
          maxLength={MAX_RECADO}
          placeholder="Uma coisa fofa, um lembrete, um bom dia…"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setEnviado(false)
          }}
        />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {!para && (
        <p className="aviso">Ainda só estás tu no casal. O recado fica à espera da outra pessoa.</p>
      )}
      {enviado && <p className="aviso">Enviado 💌</p>}
      <button type="submit" className="botao" disabled={aEnviar || texto.trim() === ''}>
        {aEnviar ? 'A enviar…' : 'Enviar'}
      </button>
    </form>
  )
}
