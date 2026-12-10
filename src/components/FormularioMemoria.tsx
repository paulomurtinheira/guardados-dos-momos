import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { lerIso, paraIso, type Dia } from '../lib/datas'
import { reduzirFoto } from '../lib/foto'
import {
  fotosQueFaltam,
  MAX_FOTOS,
  validarMemoria,
  type DadosMemoria,
  type FotoMemoria,
  type Memoria,
} from '../lib/memorias'
import { Foto } from './Foto'

interface FotoNova {
  id: string
  blob: Blob
  previa: string
}

interface FormularioMemoriaProps {
  /** null para uma memória nova. */
  inicial: Memoria | null
  hoje: Dia
  /** Dia já escolhido ao criar (por exemplo, a partir do calendário). */
  diaInicial?: Dia
  /** Endereços temporários das fotos que a memória já tem, por caminho. */
  urls: Record<string, string>
  /** Devolve uma mensagem de erro, ou null se guardou. */
  aoGuardar: (dados: DadosMemoria, novas: Blob[], removidas: FotoMemoria[]) => Promise<string | null>
  aoApagar?: () => Promise<string | null>
  aoCancelar: () => void
}

export function FormularioMemoria({ inicial, hoje, diaInicial, urls, aoGuardar, aoApagar, aoCancelar }: FormularioMemoriaProps) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [texto, setTexto] = useState(inicial?.texto ?? '')
  const [dia, setDia] = useState(paraIso(inicial?.dia ?? diaInicial ?? hoje))
  const [removidas, setRemovidas] = useState<FotoMemoria[]>([])
  const [novas, setNovas] = useState<FotoNova[]>([])
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)

  // Libertar as pré-visualizações quando o formulário fecha
  const previas = useRef<string[]>([])
  useEffect(() => {
    const guardadas = previas.current
    return () => guardadas.forEach((p) => URL.revokeObjectURL(p))
  }, [])

  const existentes = (inicial?.fotos ?? []).filter((f) => !removidas.some((r) => r.id === f.id))
  const faltam = fotosQueFaltam(existentes.length + novas.length)

  async function escolherFotos(evento: ChangeEvent<HTMLInputElement>) {
    const ficheiros = Array.from(evento.target.files ?? []).slice(0, faltam)
    const demasiadas = (evento.target.files?.length ?? 0) > faltam
    evento.target.value = '' // deixa escolher a mesma foto outra vez
    if (ficheiros.length === 0) return
    setErro(demasiadas ? `No máximo ${MAX_FOTOS} fotos por memória. Usei só as primeiras.` : null)
    setAProcessar(true)
    const feitas: FotoNova[] = []
    let falhou = false
    for (const ficheiro of ficheiros) {
      try {
        const blob = await reduzirFoto(ficheiro)
        const previa = URL.createObjectURL(blob)
        previas.current.push(previa)
        feitas.push({ id: crypto.randomUUID(), blob, previa })
      } catch {
        falhou = true
      }
    }
    setNovas((atuais) => [...atuais, ...feitas])
    if (falhou) setErro('Não consegui usar uma das fotos. Tenta outra.')
    setAProcessar(false)
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    const dados = { titulo, texto, dia: lerIso(dia) }
    const problema = validarMemoria(dados, hoje)
    if (problema) return setErro(problema)

    setErro(null)
    setAEnviar(true)
    const falha = await aoGuardar(dados, novas.map((n) => n.blob), removidas)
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
      <h1 className="pagina-titulo">{inicial ? 'Editar memória' : 'Nova memória'}</h1>
      <p className="pagina-subtitulo">
        {inicial ? 'Corrige o que for preciso.' : 'Um momento que querem guardar.'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>Como se chama?</span>
          <input
            type="text"
            maxLength={80}
            required
            placeholder="O nosso primeiro jantar"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Dia</span>
          <input type="date" value={dia} max={paraIso(hoje)} onChange={(e) => setDia(e.target.value)} />
        </label>

        <label className="campo">
          <span>O que aconteceu? (opcional)</span>
          <textarea
            rows={5}
            maxLength={3000}
            placeholder="O que sentiram, o que disseram, o que vão querer lembrar…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>

        <div className="campo">
          <span>
            Fotos ({existentes.length + novas.length} de {MAX_FOTOS})
          </span>
          {(existentes.length > 0 || novas.length > 0) && (
            <ul className="fotos-edicao">
              {existentes.map((f) => (
                <li key={f.id}>
                  <Foto url={urls[f.caminho]} titulo="Foto da memória" icone="💗" className="foto-miniatura" />
                  <button
                    type="button"
                    className="foto-tirar"
                    aria-label="Tirar esta foto"
                    onClick={() => setRemovidas((r) => [...r, f])}
                  >
                    ×
                  </button>
                </li>
              ))}
              {novas.map((n) => (
                <li key={n.id}>
                  <Foto url={n.previa} titulo="Foto nova" className="foto-miniatura" />
                  <button
                    type="button"
                    className="foto-tirar"
                    aria-label="Tirar esta foto"
                    onClick={() => setNovas((atuais) => atuais.filter((x) => x.id !== n.id))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          {faltam > 0 && (
            <label className="botao-texto">
              {existentes.length + novas.length > 0 ? 'Acrescentar fotos' : 'Escolher fotos'}
              <input type="file" accept="image/*" multiple hidden onChange={escolherFotos} />
            </label>
          )}
          {aProcessar && <span className="aviso">A preparar as fotos…</span>}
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
              Apagar esta memória
            </button>
          ))}
      </form>
    </section>
  )
}
