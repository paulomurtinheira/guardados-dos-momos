import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import { eFalhaDeRede, eSessaoMorta, lerSessaoGuardada } from '../lib/sessao'
import { chaveSessao } from '../lib/supabase'

export interface EstadoSessao {
  aCarregar: boolean
  sessao: Session | null
  /** Mensagem quando não foi possível entrar (por exemplo, sem internet). */
  erro: string | null
}

/**
 * Quem está a usar a app. Não há contas: na primeira vez cada telemóvel entra sozinho como
 * utilizador anónimo do Supabase. A sessão fica guardada no telemóvel e renova-se sozinha.
 * Se a app for desinstalada a sessão perde-se, e recupera-se com o código do casal e o nome.
 */
export function useSessao(cliente: SupabaseClient): [EstadoSessao, () => void] {
  const [estado, setEstado] = useState<EstadoSessao>({ aCarregar: true, sessao: null, erro: null })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    const definir = (sessao: Session) => {
      if (ativo) setEstado({ aCarregar: false, sessao, erro: null })
    }

    async function iniciar() {
      const { data, error: falhaSessao } = await cliente.auth.getSession()
      if (data.session) {
        // O token pode ser válido mas o utilizador já não existir (apagado na base de dados).
        // Sem esta verificação, criar o casal falharia com "algo correu mal" para sempre.
        const { error: falhaUtilizador } = await cliente.auth.getUser()
        if (!eSessaoMorta(falhaUtilizador)) return definir(data.session)
        // Terminar a sessão local dispara SIGNED_OUT, e o código de baixo entra de novo
        await cliente.auth.signOut({ scope: 'local' })
        return
      }

      // Sem internet o supabase-js não consegue renovar um token expirado e devolve "sem sessão".
      // Entrar de novo agora criaria outra pessoa e perdia-se o lugar no casal: usa-se a sessão
      // guardada. Os dados vêm do que ficou guardado no telemóvel, e a sessão renova-se quando
      // voltar a internet.
      if (eFalhaDeRede(falhaSessao)) {
        const guardada = lerSessaoGuardada(localStorage.getItem(chaveSessao))
        if (guardada) return definir(guardada)
        if (ativo) setEstado({ aCarregar: false, sessao: null, erro: mensagemDeErro(falhaSessao) })
        return
      }

      const { data: novo, error } = await cliente.auth.signInAnonymously()
      if (!ativo) return
      if (novo?.session) return definir(novo.session)
      setEstado({ aCarregar: false, sessao: null, erro: mensagemDeErro(error) })
    }
    void iniciar()

    // Só atualizar estado aqui dentro: chamar o Supabase neste callback pode bloquear
    const { data } = cliente.auth.onAuthStateChange((evento, sessao) => {
      if (sessao) definir(sessao)
      // Sessão terminada (por exemplo, dados do site apagados): entrar de novo
      else if (evento === 'SIGNED_OUT' && ativo) {
        setEstado({ aCarregar: true, sessao: null, erro: null })
        setTentativa((t) => t + 1)
      }
    })

    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [cliente, tentativa])

  const tentarOutraVez = useCallback(() => {
    setEstado({ aCarregar: true, sessao: null, erro: null })
    setTentativa((t) => t + 1)
  }, [])

  return [estado, tentarOutraVez]
}
