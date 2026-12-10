// Tema claro ou escuro. Por defeito segue o telemóvel; nas Definições cada pessoa pode forçar um deles
// (a escolha fica só neste telemóvel).

export type Preferencia = 'auto' | 'claro' | 'escuro'
export type Tema = 'claro' | 'escuro'

export const CHAVE_TEMA = 'guardados-tema'

export const COR_DA_BARRA: Record<Tema, string> = { claro: '#fff1e2', escuro: '#2b1a40' }

export function eraPreferencia(valor: unknown): valor is Preferencia {
  return valor === 'auto' || valor === 'claro' || valor === 'escuro'
}

export function resolverTema(preferencia: Preferencia, sistemaEscuro: boolean): Tema {
  if (preferencia === 'auto') return sistemaEscuro ? 'escuro' : 'claro'
  return preferencia
}

interface Armazem {
  getItem: (chave: string) => string | null
  setItem: (chave: string, valor: string) => void
}

export function lerPreferencia(armazem: Armazem): Preferencia {
  try {
    const valor = armazem.getItem(CHAVE_TEMA)
    return eraPreferencia(valor) ? valor : 'auto'
  } catch {
    return 'auto'
  }
}

export function guardarPreferencia(armazem: Armazem, preferencia: Preferencia): void {
  try {
    armazem.setItem(CHAVE_TEMA, preferencia)
  } catch {
    // sem armazenamento: o tema vale só até fechar a app
  }
}

const consultaEscuro = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Põe o tema na página: o atributo da raiz (que o CSS usa) e a cor da barra do telemóvel. */
export function aplicarTema(preferencia: Preferencia): Tema {
  const tema = resolverTema(preferencia, consultaEscuro().matches)
  document.documentElement.dataset.tema = tema
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_DA_BARRA[tema])
  return tema
}

/** Aplica o tema guardado e acompanha o telemóvel quando a preferência é "auto". */
export function iniciarTema(): void {
  aplicarTema(lerPreferencia(localStorage))
  consultaEscuro().addEventListener('change', () => {
    const preferencia = lerPreferencia(localStorage)
    if (preferencia === 'auto') aplicarTema(preferencia)
  })
}
