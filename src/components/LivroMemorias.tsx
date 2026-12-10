import { agruparPorMes, type Memoria } from '../lib/memorias'
import { Foto } from './Foto'

interface LivroMemoriasProps {
  memorias: Memoria[]
  urls: Record<string, string>
  aoAbrir: (memoria: Memoria) => void
}

/** O livro: um capítulo por mês, do mais recente para o mais antigo. */
export function LivroMemorias({ memorias, urls, aoAbrir }: LivroMemoriasProps) {
  if (memorias.length === 0) {
    return (
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          📖
        </span>
        <span>O vosso livro ainda está em branco. Guardem aqui o primeiro momento.</span>
      </div>
    )
  }

  return (
    <>
      {agruparPorMes(memorias).map((capitulo) => (
        <section key={capitulo.chave} className="capitulo">
          <h2 className="capitulo-titulo">{capitulo.titulo}</h2>
          <ul className="lista-dates">
            {capitulo.memorias.map((m) => (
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
                      {m.dia.dia} de {capitulo.titulo.split(' de ')[0]}
                      {m.fotos.length > 1 ? ` · ${m.fotos.length} fotos` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
