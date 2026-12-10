import type { ReactNode } from 'react'

interface EcraProps {
  titulo: string
  subtitulo: string
  /** Sem isto não há botão de voltar (quando o ecrã está dentro de um painel). */
  aoVoltar?: () => void
  /** Estado de carregamento da página; com "erro" mostra a mensagem e o botão para tentar outra vez. */
  estado?: { tipo: 'a-carregar' } | { tipo: 'erro'; mensagem: string } | { tipo: 'pronto' }
  aoTentar?: () => void
  children: ReactNode
}

/** O esqueleto dos ecrãs dos painéis: voltar, título e o aviso de carregar ou de erro. */
export function Ecra({ titulo, subtitulo, aoVoltar, estado, aoTentar, children }: EcraProps) {
  return (
    <section>
      {aoVoltar && (
        <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
          ← Voltar
        </button>
      )}
      <h1 className="pagina-titulo">{titulo}</h1>
      <p className="pagina-subtitulo">{subtitulo}</p>
      {estado?.tipo === 'a-carregar' ? (
        <p className="aviso">🤍 A carregar…</p>
      ) : estado?.tipo === 'erro' ? (
        <>
          <p className="mensagem-ecra">{estado.mensagem}</p>
          {aoTentar && (
            <button type="button" className="botao" onClick={aoTentar}>
              Tentar outra vez
            </button>
          )}
        </>
      ) : (
        children
      )}
    </section>
  )
}

/** Uma mensagem de erro (ou nada). */
export function Erro({ texto }: { texto: string | null }) {
  return texto ? (
    <p className="erro" role="alert">
      {texto}
    </p>
  ) : null
}

export function Vazio({ icone, texto }: { icone: string; texto: string }) {
  return (
    <div className="vazio">
      <span className="vazio-icone" aria-hidden="true">
        {icone}
      </span>
      <span>{texto}</span>
    </div>
  )
}
