/** A foto de um date, ou um ícone quando ainda não tem (ou o endereço ainda vem a caminho). */
export function Foto({
  url,
  titulo,
  className = '',
  icone = '🍽️',
}: {
  url?: string
  titulo: string
  className?: string
  /** Mostra-se quando ainda não há foto. */
  icone?: string
}) {
  if (url) return <img className={`foto ${className}`} src={url} alt={titulo} loading="lazy" />
  return (
    <div className={`foto foto-vazia ${className}`} aria-hidden="true">
      {icone}
    </div>
  )
}
