import type { ReactNode } from 'react'

export type SeparadorId = 'inicio' | 'memorias' | 'notas' | 'listas'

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
        <path d="M12 20.5C6 16 3.5 12.6 3.5 9.2A4.2 4.2 0 0 1 7.7 5c1.8 0 3.4 1 4.3 2.6C12.9 6 14.5 5 16.3 5a4.2 4.2 0 0 1 4.2 4.2c0 3.4-2.5 6.800-8.500 11.300Z" />
      </svg>
    ),
  },
  {
    id: 'memorias',
    nome: 'Memórias',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.500" y="5" width="17" height="14" rx="3" />
        <circle cx="9" cy="10" r="1.600" />
        <path d="m4 17 5-4.500 3.500 3 2.500-2 5 4" />
      </svg>
    ),
  },
  {
    id: 'notas',
    nome: 'Notas',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.500" y="5.500" width="17" height="13" rx="3" />
        <path d="m4.500 8 7.500 5.500L19.500 8" />
      </svg>
    ),
  },
  {
    id: 'listas',
    nome: 'Listas',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9.500 7h10M9.500 12h10M9.500 17h10" />
        <path d="m4.500 7 1 1 1.800-2M4.500 12l1 1 1.800-2M4.500 17l1 1 1.800-2" />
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
          {s.nome}
        </button>
      ))}
    </nav>
  )
}
