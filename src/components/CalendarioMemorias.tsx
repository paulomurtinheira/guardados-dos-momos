import { compararDias, somarMeses, type Dia } from '../lib/datas'
import { grelhaDoMes, memoriasDoMesPorDia, tituloDoMes, type Memoria } from '../lib/memorias'
import { Foto } from './Foto'

/** O mês que se vê e o dia escolhido (null se ainda não se tocou em nenhum). */
export interface VistaCalendario {
  ano: number
  mes: number
  dia: number | null
}

interface CalendarioMemoriasProps {
  memorias: Memoria[]
  urls: Record<string, string>
  hoje: Dia
  vista: VistaCalendario
  aoMudarVista: (vista: VistaCalendario) => void
  aoAbrir: (memoria: Memoria) => void
  /** Criar uma memória neste dia. */
  aoCriarNoDia: (dia: Dia) => void
}

const DIAS_DA_SEMANA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

/** As memórias num calendário: os dias com memórias ficam marcados; tocar num abre o dia. */
export function CalendarioMemorias({
  memorias,
  urls,
  hoje,
  vista,
  aoMudarVista,
  aoAbrir,
  aoCriarNoDia,
}: CalendarioMemoriasProps) {
  const porDia = memoriasDoMesPorDia(memorias, vista.ano, vista.mes)
  const primeiroDoMes: Dia = { ano: vista.ano, mes: vista.mes, dia: 1 }
  const titulo = tituloDoMes(primeiroDoMes)

  function irParaMes(meses: number) {
    const novo = somarMeses(primeiroDoMes, meses)
    aoMudarVista({ ano: novo.ano, mes: novo.mes, dia: null })
  }

  const escolhido = vista.dia ? { ...primeiroDoMes, dia: vista.dia } : null
  const doDia = vista.dia ? (porDia.get(vista.dia) ?? []) : []
  const noFuturo = escolhido ? compararDias(escolhido, hoje) > 0 : false

  return (
    <div className="calendario">
      <div className="calendario-cab">
        <button type="button" className="chip" aria-label="Mês anterior" onClick={() => irParaMes(-1)}>
          ‹
        </button>
        <h2 className="calendario-mes">{titulo}</h2>
        <button type="button" className="chip" aria-label="Mês seguinte" onClick={() => irParaMes(1)}>
          ›
        </button>
      </div>

      <div className="calendario-grelha" role="grid" aria-label={titulo}>
        {DIAS_DA_SEMANA.map((letra, i) => (
          <span key={i} className="calendario-semana" aria-hidden="true">
            {letra}
          </span>
        ))}
        {grelhaDoMes(vista.ano, vista.mes).flat().map((dia, i) => {
          if (dia === null) return <span key={i} />
          const quantas = porDia.get(dia)?.length ?? 0
          const eHoje = compararDias({ ...primeiroDoMes, dia }, hoje) === 0
          const classes = [
            'calendario-dia',
            quantas > 0 ? 'calendario-com' : '',
            eHoje ? 'calendario-hoje' : '',
            vista.dia === dia ? 'calendario-escolhido' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={i}
              type="button"
              className={classes}
              aria-pressed={vista.dia === dia}
              aria-label={`${dia} de ${titulo.split(' de ')[0]}${quantas > 0 ? `, ${quantas} ${quantas === 1 ? 'memória' : 'memórias'}` : ''}`}
              onClick={() => aoMudarVista({ ...vista, dia: vista.dia === dia ? null : dia })}
            >
              {dia}
              {quantas > 0 && (
                <span className="calendario-coracao" aria-hidden="true">
                  {quantas > 1 ? quantas : '♥'}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="calendario-dia-aberto">
        {!escolhido ? (
          <p className="aviso calendario-dica">Toca num dia para ver as memórias.</p>
        ) : doDia.length > 0 ? (
          <ul className="lista-dates">
            {doDia.map((m) => (
              <li key={m.id}>
                <button type="button" className="date-cartao" onClick={() => aoAbrir(m)}>
                  <Foto
                    url={m.fotos[0] ? urls[m.fotos[0].caminho] : undefined}
                    titulo={m.titulo}
                    icone="💗"
                    className="foto-pequena"
                  />
                  <span className="date-texto">
                    <span className="date-titulo">{m.titulo}</span>
                    <span className="date-detalhe">
                      {m.fotos.length > 1 ? `${m.fotos.length} fotos` : m.fotos.length === 1 ? '1 foto' : 'Sem fotos'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : noFuturo ? (
          <p className="aviso calendario-dica">Este dia ainda não chegou.</p>
        ) : (
          <div className="vazio calendario-vazio">
            <span>Sem memórias neste dia.</span>
            <button type="button" className="chip" onClick={() => aoCriarNoDia(escolhido)}>
              + Criar uma memória
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
