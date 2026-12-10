import type { Membro } from '../lib/casal'

interface MaisProps {
  email: string
  membros: Membro[]
  aoSair: () => void
}

export function Mais({ email, membros, aoSair }: MaisProps) {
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
        <span className="cartao-rotulo">Conta</span>
        <span className="cartao-valor">{membros.map((m) => m.nome).join(' & ')}</span>
        <span className="cartao-detalhe">{email}</span>
        <button type="button" className="botao-texto" onClick={aoSair}>
          Sair
        </button>
      </div>
    </section>
  )
}
