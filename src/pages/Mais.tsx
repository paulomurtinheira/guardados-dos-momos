import { CodigoCasal } from '../components/CodigoCasal'
import type { Casal, Membro } from '../lib/casal'

interface MaisProps {
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
}

export function Mais({ casal, membros, eu }: MaisProps) {
  return (
    <section>
      <h1 className="pagina-titulo">Mais</h1>
      <p className="pagina-subtitulo">Notas, listas e o que vier a seguir</p>

      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          ✨
        </span>
        <span>Notas e listas partilhadas. Em breve.</span>
      </div>

      <div className="cartao conta">
        <span className="cartao-rotulo">O vosso casal</span>
        <span className="cartao-valor">
          {membros.map((m) => (m.id === eu ? `${m.nome} (tu)` : m.nome)).join(' & ')}
        </span>
      </div>

      <div className="cartao convite">
        <span className="cartao-rotulo">🔑 Código do casal</span>
        <span className="cartao-detalhe">
          Guarda-o nas tuas notas. Se desinstalares a app, entras outra vez com este código e o teu
          nome, e está tudo lá.
        </span>
        <CodigoCasal codigo={casal.codigoConvite} />
      </div>
    </section>
  )
}
