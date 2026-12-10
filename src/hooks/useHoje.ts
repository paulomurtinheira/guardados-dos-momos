import { useEffect, useState } from 'react'
import { compararDias, diaDeHoje, type Dia } from '../lib/datas'

/**
 * O dia de hoje, atualizado sozinho. Numa PWA instalada a app fica em memória
 * quando se sai dela, por isso é preciso reavaliar a data ao voltar e à meia-noite.
 */
export function useHoje(): Dia {
  const [hoje, setHoje] = useState<Dia>(() => diaDeHoje())

  useEffect(() => {
    const atualizar = () =>
      setHoje((atual) => {
        const novo = diaDeHoje()
        // Mantém o mesmo objeto se o dia não mudou, para não re-renderizar à toa
        return compararDias(atual, novo) === 0 ? atual : novo
      })

    const intervalo = setInterval(atualizar, 60_000)
    document.addEventListener('visibilitychange', atualizar)
    window.addEventListener('focus', atualizar)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', atualizar)
      window.removeEventListener('focus', atualizar)
    }
  }, [])

  return hoje
}
