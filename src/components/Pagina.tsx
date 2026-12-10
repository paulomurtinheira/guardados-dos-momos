interface PaginaProps {
  titulo: string
  subtitulo: string
  icone: string
  mensagemVazia: string
}

// Casca comum às páginas enquanto as funcionalidades não existem (etapas 2 a 6)
export function Pagina({ titulo, subtitulo, icone, mensagemVazia }: PaginaProps) {
  return (
    <section>
      <h1 className="pagina-titulo">{titulo}</h1>
      <p className="pagina-subtitulo">{subtitulo}</p>
      <div className="vazio">
        <span className="vazio-icone" aria-hidden="true">
          {icone}
        </span>
        <span>{mensagemVazia}</span>
      </div>
    </section>
  )
}
