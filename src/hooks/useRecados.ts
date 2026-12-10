import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import { recadoDaLinha, validarRecado, type LinhaRecado, type Recado } from '../lib/recados'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoRecados =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; recados: Recado[] }

export interface AcoesRecados {
  /** Devolve uma mensagem de erro, ou null se correu bem. */
  enviar: (texto: string) => Promise<string | null>
  marcarLido: (recado: Recado) => Promise<string | null>
  apagar: (recado: Recado) => Promise<string | null>
  recarregar: () => Promise<void>
}

/** Os recados do casal, os últimos 100. */
export function useRecados(cliente: SupabaseClient): [EstadoRecados, AcoesRecados] {
  const [estado, setEstado] = useState<EstadoRecados>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const { data, error } = await cliente
      .from('recados')
      .select('id, de_id, texto, lido_em, criado_em')
      .order('criado_em', { ascending: false })
      .limit(100)
      .returns<LinhaRecado[]>()
    if (error) {
      const mensagem = mensagemDeErro(error)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    setEstado({ tipo: 'pronto', recados: (data ?? []).map(recadoDaLinha) })
  }, [cliente])

  useCarregarEAoVoltar(recarregar)

  const acoes: AcoesRecados = {
    recarregar,

    async enviar(texto) {
      const problema = validarRecado(texto)
      if (problema) return problema
      const { error } = await cliente.from('recados').insert({ texto: texto.trim() })
      if (error) return mensagemDeErro(error)
      await recarregar()
      return null
    },

    async marcarLido(recado) {
      const { data, error } = await cliente
        .from('recados')
        .update({ lido_em: new Date().toISOString() })
        .eq('id', recado.id)
        .select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async apagar(recado) {
      const { data, error } = await cliente.from('recados').delete().eq('id', recado.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}
