import { useState } from 'react'
import { confetti } from '../lib/confetti'
import { linkSeguro, nomeDoSite, type Presente } from '../lib/presentes'

interface ListaPresentesProps {
  presentes: Presente[]
  /** Se são os meus presentes (editar, "recebi") ou os da outra pessoa ("vou oferecer"). */
  meus: boolean
  /** Ids dos presentes que eu reservei. Só faz sentido na lista da outra pessoa. */
  reservados: Set<string>
  /** Texto quando não há nada. */
  vazio: string
  aoEditar: (presente: Presente) => void
  aoMarcarRecebido: (presente: Presente, recebido: boolean) => Promise<string | null>
  aoReservar: (presente: Presente, reservar: boolean) => Promise<string | null>
}

/** Os presentes de uma pessoa, com o que se pode fazer em cada um. */
export function ListaPresentes({
  presentes,
  meus,
  reservados,
  vazio,
  aoEditar,
  aoMarcarRecebido,
  aoReservar,
}: ListaPresentesProps) {
  const [aTrabalhar, setATrabalhar] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function fazer(id: string, acao: () => Promise<string | null>) {
    setErro(null)
    setATrabalhar(id)
    setErro(await acao())
    setATrabalhar(null)
  }

  if (presentes.length === 0) {
    return (
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          🎁
        </span>
        <span>{vazio}</span>
      </div>
    )
  }

  return (
    <>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <ul className="lista-presentes">
        {presentes.map((p) => {
          const link = linkSeguro(p.link)
          const reservado = reservados.has(p.id)
          return (
            <li key={p.id} className={`presente${p.recebido ? ' presente-recebido' : ''}`}>
              <span className="date-titulo">{p.titulo}</span>
              {link && (
                <a className="presente-link" href={link} target="_blank" rel="noopener noreferrer">
                  {nomeDoSite(link)} ↗
                </a>
              )}
              {p.nota && <span className="date-detalhe">{p.nota}</span>}

              <div className="presente-acoes">
                {meus ? (
                  <>
                    <button
                      type="button"
                      className="chip"
                      disabled={aTrabalhar === p.id}
                      onClick={(e) => {
                        if (!p.recebido) confetti({ x: e.clientX, y: e.clientY })
                        void fazer(p.id, () => aoMarcarRecebido(p, !p.recebido))
                      }}
                    >
                      {p.recebido ? 'Afinal ainda não' : 'Recebi 🎉'}
                    </button>
                    <button type="button" className="chip" onClick={() => aoEditar(p)}>
                      Editar
                    </button>
                  </>
                ) : p.recebido ? (
                  <span className="date-detalhe">Já recebeu 🎉</span>
                ) : (
                  <button
                    type="button"
                    className={`chip${reservado ? ' chip-ativo' : ''}`}
                    aria-pressed={reservado}
                    disabled={aTrabalhar === p.id}
                    onClick={() => fazer(p.id, () => aoReservar(p, !reservado))}
                  >
                    {reservado ? 'Vais oferecer 🎁' : 'Vou oferecer'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
