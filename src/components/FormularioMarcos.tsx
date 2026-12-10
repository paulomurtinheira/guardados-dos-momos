import { useState, type FormEvent } from 'react'
import type { Marcos } from '../lib/casal'
import { compararDias, lerIso, paraIso, type Dia } from '../lib/datas'

interface FormularioMarcosProps {
  inicial: Marcos | null
  hoje: Dia
  /** Devolve uma mensagem de erro, ou null se guardou. */
  aoGuardar: (marcos: Marcos) => Promise<string | null>
  /** Só existe quando já há datas guardadas (editar); a primeira vez não se pode cancelar. */
  aoCancelar?: () => void
}

export function FormularioMarcos({ inicial, hoje, aoGuardar, aoCancelar }: FormularioMarcosProps) {
  const [conhecemos, setConhecemos] = useState(inicial ? paraIso(inicial.conhecemos) : '')
  const [namoro, setNamoro] = useState(inicial ? paraIso(inicial.namoro) : '')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  const maximo = paraIso(hoje)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    const c = lerIso(conhecemos)
    const n = lerIso(namoro)
    if (!c || !n) {
      setErro('Preenche as duas datas.')
    } else if (compararDias(c, hoje) > 0 || compararDias(n, hoje) > 0) {
      setErro('As datas não podem estar no futuro.')
    } else if (compararDias(c, n) > 0) {
      setErro('Só se pode começar a namorar depois de se conhecerem.')
    } else {
      setErro(null)
      setAEnviar(true)
      const falha = await aoGuardar({ conhecemos: c, namoro: n })
      setAEnviar(false)
      setErro(falha) // null quando correu bem: o ecrã muda sozinho
    }
  }

  return (
    <section>
      <h1 className="pagina-titulo">{inicial ? 'As nossas datas' : 'Bem-vindos'}</h1>
      <p className="pagina-subtitulo">
        {inicial ? 'Corrige o que for preciso.' : 'Para começar, quais são as nossas datas?'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>Quando nos conhecemos</span>
          <input
            type="date"
            value={conhecemos}
            max={maximo}
            onChange={(e) => setConhecemos(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Quando começámos a namorar</span>
          <input
            type="date"
            value={namoro}
            max={maximo}
            onChange={(e) => setNamoro(e.target.value)}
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
        {aoCancelar && (
          <button type="button" className="botao-texto" onClick={aoCancelar}>
            Cancelar
          </button>
        )}
      </form>
    </section>
  )
}
