import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

export interface EstadoSessao {
  aCarregar: boolean
  sessao: Session | null
}

/** Quem está autenticado. A sessão fica guardada no telemóvel e renova-se sozinha. */
export function useSessao(cliente: SupabaseClient): EstadoSessao {
  const [estado, setEstado] = useState<EstadoSessao>({ aCarregar: true, sessao: null })

  useEffect(() => {
    let ativo = true
    const definir = (sessao: Session | null) => {
      if (ativo) setEstado({ aCarregar: false, sessao })
    }

    void cliente.auth.getSession().then(({ data }) => definir(data.session))
    // Só atualizar estado aqui dentro: chamar o Supabase neste callback pode bloquear
    const { data } = cliente.auth.onAuthStateChange((_evento, sessao) => definir(sessao))

    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [cliente])

  return estado
}
