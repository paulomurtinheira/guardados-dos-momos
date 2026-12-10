import type { ReactNode } from 'react'
import type { SeparadorId } from '../lib/navegacao'

export type { SeparadorId }

interface Separador {
  id: SeparadorId
  nome: string
  icone: ReactNode
}

const SEPARADORES: Separador[] = [
  {
    id: 'inicio',
    nome: 'Início',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5C6 16 3.5 12.6 3.5 9.2A4.2 4.2 0 0 1 7.7 5c1.8 0 3.4 1 4.3 2.6C12.9 6 14.5 5 16.3 5a4.2 4.2 0 0 1 4.2 4.2c0 3.4-2.5 6.8-8.5 11.3Z" />
      </svg>
    ),
  },
  {
    id: 'memorias',
    nome: 'Memórias',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="14" rx="3" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="m4 17 5-4.5 3.5 3 2.5-2 5 4" />
      </svg>
    ),
  },
  {
    id: 'dates',
    nome: 'Dates',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    id: 'nos',
    nome: 'Nós',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5v-3.5H4A1.5 1.5 0 0 1 2.5 15V7A1.5 1.5 0 0 1 4 5.5Z" />
        <path d="M12 13.2c-2.4-1.8-3.4-3.1-3.4-4.3a1.7 1.7 0 0 1 3.4-.5 1.7 1.7 0 0 1 3.4.5c0 1.2-1 2.5-3.4 4.3Z" />
      </svg>
    ),
  },
  {
    id: 'organizar',
    nome: 'Organizar',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="3.5" width="16" height="17" rx="3" />
        <path d="m8 9 1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H17M14.5 15.5H17" />
      </svg>
    ),
  },
]

interface TabBarProps {
  ativo: SeparadorId
  aoEscolher: (id: SeparadorId) => void
}

export function TabBar({ ativo, aoEscolher }: TabBarProps) {
  return (
    <nav className="tabs" aria-label="Navegação principal">
      {SEPARADORES.map((s) => (
        <button
          key={s.id}
          type="button"
          className="tab"
          aria-current={s.id === ativo ? 'page' : undefined}
          onClick={() => aoEscolher(s.id)}
        >
          {s.icone}
          <span>{s.nome}</span>
        </button>
      ))}
    </nav>
  )
}
