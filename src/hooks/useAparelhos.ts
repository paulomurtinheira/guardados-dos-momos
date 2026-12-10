import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'
import { aparelhoDaLinha, validarNome, type Aparelho, type LinhaAparelho } from '../lib/aparelhos'
import { mensagemDeErro } from '../lib/erros'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoAparelhos =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; aparelhos: Aparelho[] }

export interface AcoesAparelhos {
  /** Muda o nome do aparelho onde se está. Devolve uma mensagem de erro, ou null. */
  renomear: (nome: string) => Promise<string | null>
  /** Tira da lista outro aparelho da mesma pessoa. */
  remover: (aparelho: Aparelho) => Promise<string | null>
  recarregar: () => Promise<void>
}

/** Os aparelhos da pessoa que está a usar a app. */
export function useAparelhos(cliente: SupabaseClient): [EstadoAparelhos, AcoesAparelhos] {
  const [estado, setEstado] = useState<EstadoAparelhos>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const { data, error } = await cliente.rpc('meus_aparelhos')
    if (error) {
      const mensagem = mensagemDeErro(error)
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    setEstado({ tipo: 'pronto', aparelhos: ((data ?? []) as LinhaAparelho[]).map(aparelhoDaLinha) })
  }, [cliente])

  useCarregarEAoVoltar(recarregar)

  const acoes: AcoesAparelhos = {
    recarregar,

    async renomear(nome) {
      const problema = validarNome(nome)
      if (problema) return problema
      const { error } = await cliente.rpc('registar_aparelho', { p_nome: nome.trim() })
      if (error) return mensagemDeErro(error)
      await recarregar()
      return null
    },

    async remover(aparelho) {
      if (aparelho.este) return 'Não podes tirar o aparelho que estás a usar.'
      const { data, error } = await cliente.rpc('remover_aparelho', { p_id: aparelho.id })
      if (error) return mensagemDeErro(error)
      if (!data) return 'Esse aparelho já não está na lista.'
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}
