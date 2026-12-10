import type { ReactNode } from 'react'

export type SeparadorId = 'inicio' | 'memorias' | 'dates' | 'presentes' | 'mais'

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
    id: 'presentes',
    nome: 'Presentes',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="10.5" width="16" height="9.5" rx="2" />
        <rect x="3" y="7.5" width="18" height="3" rx="1.5" />
        <path d="M12 7.5V20M12 7.5c-1.4-3-5-3.2-5-1.2s3.4 1.2 5 1.2Zm0 0c1.4-3 5-3.2 5-1.2s-3.4 1.2-5 1.2Z" />
      </svg>
    ),
  },
  {
    id: 'mais',
    nome: 'Mais',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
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
