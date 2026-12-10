import { useState, type FormEvent } from 'react'
import { validarPresente, type DadosPresente, type Presente } from '../lib/presentes'

interface FormularioPresenteProps {
  /** null para um presente novo. */
  inicial: Presente | null
  /** Devolve uma mensagem de erro, ou null se guardou. */
  aoGuardar: (dados: DadosPresente) => Promise<string | null>
  aoApagar?: () => Promise<string | null>
  aoCancelar: () => void
}

export function FormularioPresente({ inicial, aoGuardar, aoApagar, aoCancelar }: FormularioPresenteProps) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [link, setLink] = useState(inicial?.link ?? '')
  const [nota, setNota] = useState(inicial?.nota ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    const dados = { titulo, link, nota }
    const problema = validarPresente(dados)
    if (problema) return setErro(problema)

    setErro(null)
    setAEnviar(true)
    const falha = await aoGuardar(dados)
    setAEnviar(false)
    setErro(falha) // null quando correu bem: o ecrã muda sozinho
  }

  async function apagar() {
    if (!aoApagar) return
    setAEnviar(true)
    setErro(await aoApagar())
    setAEnviar(false)
  }

  return (
    <section>
      <h1 className="pagina-titulo">{inicial ? 'Editar presente' : 'Novo presente'}</h1>
      <p className="pagina-subtitulo">
        {inicial ? 'Corrige o que for preciso.' : 'Algo que gostavas de receber.'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>O que é?</span>
          <input
            type="text"
            maxLength={80}
            required
            placeholder="Um livro, um perfume, umas sapatilhas…"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Link (opcional)</span>
          <input
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={500}
            placeholder="Cola aqui o endereço da loja"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Nota (opcional)</span>
          <textarea
            rows={3}
            maxLength={500}
            placeholder="Tamanho, cor, onde viste…"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </label>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="botao" disabled={aEnviar}>
          {aEnviar ? 'A guardar…' : 'Guardar'}
        </button>
        <button type="button" className="botao-texto" onClick={aoCancelar} disabled={aEnviar}>
          Cancelar
        </button>

        {aoApagar &&
          (aConfirmarApagar ? (
            <button type="button" className="botao-texto botao-perigo" onClick={apagar} disabled={aEnviar}>
              Tens a certeza? Apagar para sempre
            </button>
          ) : (
            <button type="button" className="botao-texto" onClick={() => setAConfirmarApagar(true)}>
              Apagar este presente
            </button>
          ))}
      </form>
    </section>
  )
}
