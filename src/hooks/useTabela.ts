import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoTabela<T> =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; itens: T[] }

export interface AcoesTabela {
  /** Cada ação devolve uma mensagem de erro, ou null se correu bem. */
  inserir: (colunas: Record<string, unknown>) => Promise<string | null>
  atualizar: (id: string, colunas: Record<string, unknown>) => Promise<string | null>
  apagar: (id: string) => Promise<string | null>
  recarregar: () => Promise<void>
}

/**
 * Uma tabela do casal lida por inteiro e mantida em dia (volta a ler ao voltar à app).
 * `converter` transforma cada linha; devolve null para ignorar uma linha estragada.
 */
export function useTabela<L, T>(
  cliente: SupabaseClient,
  tabela: string,
  colunas: string,
  converter: (linha: L) => T | null,
): [EstadoTabela<T>, AcoesTabela] {
  const [estado, setEstado] = useState<EstadoTabela<T>>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const { data, error } = await cliente.from(tabela).select(colunas).returns<L[]>()
    if (error) {
      const mensagem = mensagemDeErro(error)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    const itens: T[] = []
    for (const linha of data ?? []) {
      const item = converter(linha)
      if (item !== null) itens.push(item)
    }
    setEstado({ tipo: 'pronto', itens })
    // `converter` é sempre uma função estável do módulo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente, tabela, colunas])

  useCarregarEAoVoltar(recarregar)

  const acoes: AcoesTabela = {
    recarregar,

    async inserir(cols) {
      const { error } = await cliente.from(tabela).insert(cols)
      if (error) return mensagemDeErro(error)
      await recarregar()
      return null
    },

    async atualizar(id, cols) {
      // .select() devolve as linhas alteradas: vazio quer dizer que nada foi guardado
      const { data, error } = await cliente.from(tabela).update(cols).eq('id', id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async apagar(id) {
      const { data, error } = await cliente.from(tabela).delete().eq('id', id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}

/** Os itens quando já carregou, senão uma lista vazia (para os cartões do Início, que não mostram erros). */
export const itensOuVazio = <T,>(e: EstadoTabela<T>): T[] => (e.tipo === 'pronto' ? e.itens : [])
