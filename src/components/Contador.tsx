import {
  decompor,
  diasEntre,
  proximoMesversario,
  type Dia,
} from '../lib/datas'
import type { Marcos } from '../lib/armazenamento'
import { descreverDuracao, formatarData, plural, rotuloMeses } from '../lib/texto'

interface ContadorProps {
  marcos: Marcos
  hoje: Dia
  aoEditar: () => void
}

export function Contador({ marcos, hoje, aoEditar }: ContadorProps) {
  const diasNamoro = Math.max(diasEntre(marcos.namoro, hoje), 0)
  const diasConhecer = Math.max(diasEntre(marcos.conhecemos, hoje), 0)
  const proximo = proximoMesversario(marcos.namoro, hoje)
  const eAniversario = proximo.n % 12 === 0

  return (
    <section>
      <h1 className="pagina-titulo">Guardados dos Momos</h1>
      <p className="pagina-subtitulo">O nosso cantinho</p>

      <div className="hero">
        <span className="hero-rotulo">Juntos há</span>
        <span className="hero-numero">{diasNamoro}</span>
        <span className="hero-unidade">{plural(diasNamoro, 'dia', 'dias')}</span>
        <span className="hero-detalhe">{descreverDuracao(decompor(marcos.namoro, hoje))}</span>
      </div>

      <div className="cartao">
        <span className="cartao-rotulo">
          {proximo.diasAte === 0
            ? '🎉 É hoje!'
            : eAniversario
              ? 'Próximo aniversário'
              : 'Próximo mesversário'}
        </span>
        <span className="cartao-valor">
          {proximo.diasAte === 0
            ? `Fazemos ${rotuloMeses(proximo.n)} de namoro`
            : `Faltam ${proximo.diasAte} ${plural(proximo.diasAte, 'dia', 'dias')}`}
        </span>
        {proximo.diasAte !== 0 && (
          <span className="cartao-detalhe">
            {formatarData(proximo.data)} · {rotuloMeses(proximo.n)}
          </span>
        )}
      </div>

      <div className="cartao">
        <span className="cartao-rotulo">Desde que nos conhecemos</span>
        <span className="cartao-valor">
          {diasConhecer} {plural(diasConhecer, 'dia', 'dias')}
        </span>
        <span className="cartao-detalhe">{formatarData(marcos.conhecemos)}</span>
      </div>

      <button type="button" className="botao-texto" onClick={aoEditar}>
        Editar datas
      </button>
    </section>
  )
}
