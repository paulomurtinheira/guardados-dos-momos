import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import {
  colunasNota,
  maisRecentesPrimeiro,
  notaDaLinha,
  validarNota,
  type DadosNota,
  type LinhaNota,
  type Nota,
} from '../lib/notas'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoNotas =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; notas: Nota[] }

export interface AcoesNotas {
  /** Cria (sem `atual`) ou atualiza uma nota. Devolve uma mensagem de erro, ou null se correu bem. */
  guardar: (dados: DadosNota, atual?: Nota) => Promise<string | null>
  apagar: (nota: Nota) => Promise<string | null>
  recarregar: () => Promise<void>
}

/** As notas partilhadas do casal. A última a guardar fica (não há edição em simultâneo). */
export function useNotas(cliente: SupabaseClient): [EstadoNotas, AcoesNotas] {
  const [estado, setEstado] = useState<EstadoNotas>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const { data, error } = await cliente
      .from('notas')
      .select('id, titulo, texto, atualizado_em')
      .returns<LinhaNota[]>()
    if (error) {
      const mensagem = mensagemDeErro(error)
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    setEstado({ tipo: 'pronto', notas: maisRecentesPrimeiro((data ?? []).map(notaDaLinha)) })
  }, [cliente])

  useCarregarEAoVoltar(recarregar)

  const acoes: AcoesNotas = {
    recarregar,

    async guardar(dados, atual) {
      const problema = validarNota(dados)
      if (problema) return problema
      const colunas = colunasNota(dados)
      const resposta = atual
        ? await cliente.from('notas').update(colunas).eq('id', atual.id).select('id')
        : await cliente.from('notas').insert(colunas).select('id')
      if (resposta.error) return mensagemDeErro(resposta.error)
      if (!resposta.data || resposta.data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async apagar(nota) {
      const { data, error } = await cliente.from('notas').delete().eq('id', nota.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}
