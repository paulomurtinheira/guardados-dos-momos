import type { ReactNode } from 'react'

/** Ecrã inteiro sem barra de separadores (carregar, entrar, ligar ao casal). */
export function Casca({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <main className="conteudo">{children}</main>
    </div>
  )
}
