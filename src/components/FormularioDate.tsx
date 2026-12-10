import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import type { MudancaFoto } from '../hooks/useDates'
import { lerIso, paraIso, type Dia } from '../lib/datas'
import { validarDate, type DadosDate, type DateCasal, type EstadoDate } from '../lib/dates'
import { reduzirFoto } from '../lib/foto'
import { Foto } from './Foto'

const ESTADOS: Array<[EstadoDate, string]> = [
  ['ideia', 'Ideia'],
  ['marcado', 'Marcado'],
  ['feito', 'Já fizemos'],
]

interface FormularioDateProps {
  /** null para um date novo. */
  inicial: DateCasal | null
  /** Para abrir já em "Já fizemos" (ao marcar uma ideia como feita). */
  estadoInicial?: EstadoDate
  hoje: Dia
  /** Endereço da foto que o date já tem. */
  urlFoto?: string
  /** Devolve uma mensagem de erro, ou null se guardou. */
  aoGuardar: (dados: DadosDate, foto: MudancaFoto) => Promise<string | null>
  aoApagar?: () => Promise<string | null>
  aoCancelar: () => void
}

export function FormularioDate({
  inicial,
  estadoInicial,
  hoje,
  urlFoto,
  aoGuardar,
  aoApagar,
  aoCancelar,
}: FormularioDateProps) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [local, setLocal] = useState(inicial?.local ?? '')
  const [nota, setNota] = useState(inicial?.nota ?? '')
  const [estado, setEstado] = useState<EstadoDate>(estadoInicial ?? inicial?.estado ?? 'ideia')
  const [quando, setQuando] = useState(() => {
    if (inicial?.quando) return paraIso(inicial.quando)
    return (estadoInicial ?? inicial?.estado) === 'feito' ? paraIso(hoje) : ''
  })
  const [foto, setFoto] = useState<MudancaFoto>(undefined)
  const [previa, setPrevia] = useState<string | null>(null)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)

  // Libertar a pré-visualização quando muda ou o formulário fecha
  useEffect(() => {
    return () => {
      if (previa) URL.revokeObjectURL(previa)
    }
  }, [previa])

  async function escolherFoto(evento: ChangeEvent<HTMLInputElement>) {
    const ficheiro = evento.target.files?.[0]
    evento.target.value = '' // deixa escolher a mesma foto outra vez
    if (!ficheiro) return
    setErro(null)
    setAProcessar(true)
    try {
      const reduzida = await reduzirFoto(ficheiro)
      setFoto(reduzida)
      setPrevia(URL.createObjectURL(reduzida))
    } catch {
      setErro('Não consegui usar essa foto. Tenta outra.')
    }
    setAProcessar(false)
  }

  function tirarFoto() {
    setFoto(null)
    setPrevia(null)
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    const dados = { titulo, local, nota, estado, quando: lerIso(quando) }
    const problema = validarDate(dados, hoje)
    if (problema) return setErro(problema)

    setErro(null)
    setAEnviar(true)
    const falha = await aoGuardar(dados, foto)
    setAEnviar(false)
    setErro(falha) // null quando correu bem: o ecrã muda sozinho
  }

  async function apagar() {
    if (!aoApagar) return
    setAEnviar(true)
    setErro(await aoApagar())
    setAEnviar(false)
  }

  // O que mostrar na foto: a nova, ou a que já tinha (a não ser que tenha sido tirada)
  const urlAMostrar = foto === null ? undefined : (previa ?? urlFoto)

  return (
    <section>
      <h1 className="pagina-titulo">{inicial ? 'Editar date' : 'Novo date'}</h1>
      <p className="pagina-subtitulo">
        {inicial ? 'Corrige o que for preciso.' : 'Uma ideia, um dia marcado ou algo que já fizeram.'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <div className="alternar" role="tablist" aria-label="Em que ponto está?">
          {ESTADOS.map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={estado === valor}
              onClick={() => {
                setEstado(valor)
                if (valor === 'feito' && !quando) setQuando(paraIso(hoje))
              }}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <label className="campo">
          <span>O que é?</span>
          <input
            type="text"
            maxLength={80}
            required
            placeholder="Jantar no rio, cinema, piquenique…"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Onde? (opcional)</span>
          <input type="text" maxLength={120} value={local} onChange={(e) => setLocal(e.target.value)} />
        </label>

        {estado !== 'ideia' && (
          <label className="campo">
            <span>{estado === 'feito' ? 'Dia em que foi' : 'Dia marcado'}</span>
            <input
              type="date"
              value={quando}
              max={estado === 'feito' ? paraIso(hoje) : undefined}
              onChange={(e) => setQuando(e.target.value)}
            />
          </label>
        )}

        <label className="campo">
          <span>Nota (opcional)</span>
          <textarea rows={3} maxLength={1000} value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>

        <div className="campo">
          <span>Foto (opcional)</span>
          {urlAMostrar && <Foto url={urlAMostrar} titulo={titulo || 'Foto do date'} className="foto-previa" />}
          <div className="acoes-foto">
            <label className="botao-texto">
              {urlAMostrar ? 'Trocar foto' : 'Escolher foto'}
              <input type="file" accept="image/*" hidden onChange={escolherFoto} />
            </label>
            {urlAMostrar && (
              <button type="button" className="botao-texto" onClick={tirarFoto}>
                Tirar foto
              </button>
            )}
          </div>
          {aProcessar && <span className="aviso">A preparar a foto…</span>}
        </div>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="botao" disabled={aEnviar || aProcessar}>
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
              Apagar este date
            </button>
          ))}
      </form>
    </section>
  )
}
