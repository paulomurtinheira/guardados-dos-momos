import { useEffect } from 'react'

/**
 * Corre `recarregar` quando o ecrã abre e sempre que se volta à app
 * (por exemplo, depois de a outra pessoa ter escrito algo).
 */
export function useCarregarEAoVoltar(recarregar: () => Promise<void>) {
  useEffect(() => {
    void recarregar()
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void recarregar()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [recarregar])
}
