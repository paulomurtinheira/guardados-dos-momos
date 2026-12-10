import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import {
  listasDasLinhas,
  validarItem,
  validarTituloLista,
  type ItemLista,
  type LinhaItem,
  type LinhaLista,
  type Lista,
} from '../lib/listas'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoListas =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; listas: Lista[] }

export interface AcoesListas {
  /** Cria a lista e devolve o seu id, ou uma mensagem de erro. */
  criar: (titulo: string) => Promise<{ id: string } | { erro: string }>
  renomear: (lista: Lista, titulo: string) => Promise<string | null>
  apagar: (lista: Lista) => Promise<string | null>
  acrescentarItem: (lista: Lista, texto: string) => Promise<string | null>
  alternarItem: (item: ItemLista) => Promise<string | null>
  apagarItem: (item: ItemLista) => Promise<string | null>
  recarregar: () => Promise<void>
}

/** As listas partilhadas do casal e os seus itens. */
export function useListas(cliente: SupabaseClient): [EstadoListas, AcoesListas] {
  const [estado, setEstado] = useState<EstadoListas>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const [listas, itens] = await Promise.all([
      cliente.from('listas').select('id, titulo, criado_em').returns<LinhaLista[]>(),
      cliente.from('lista_itens').select('id, lista_id, texto, feito, criado_em').returns<LinhaItem[]>(),
    ])
    const falha = listas.error ?? itens.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    setEstado({ tipo: 'pronto', listas: listasDasLinhas(listas.data ?? [], itens.data ?? []) })
  }, [cliente])

  useCarregarEAoVoltar(recarregar)

  /** Corre um pedido que mexe numa linha, confirma que mexeu mesmo e recarrega. */
  async function mexer(
    pedido: PromiseLike<{ error: { message: string } | null; data: unknown[] | null }>,
    falhou: string,
  ): Promise<string | null> {
    const { error, data } = await pedido
    if (error) return mensagemDeErro(error)
    if (!data || data.length === 0) return falhou
    await recarregar()
    return null
  }

  const acoes: AcoesListas = {
    recarregar,

    async criar(titulo) {
      const problema = validarTituloLista(titulo)
      if (problema) return { erro: problema }
      const { data, error } = await cliente.from('listas').insert({ titulo: titulo.trim() }).select('id')
      if (error) return { erro: mensagemDeErro(error) }
      if (!data || data.length === 0) return { erro: 'Não foi possível guardar. Tenta outra vez.' }
      await recarregar()
      return { id: data[0].id as string }
    },

    async renomear(lista, titulo) {
      const problema = validarTituloLista(titulo)
      if (problema) return problema
      return mexer(
        cliente.from('listas').update({ titulo: titulo.trim() }).eq('id', lista.id).select('id'),
        'Não foi possível guardar. Tenta outra vez.',
      )
    },

    apagar: (lista) =>
      mexer(
        cliente.from('listas').delete().eq('id', lista.id).select('id'),
        'Não foi possível apagar. Tenta outra vez.',
      ),

    async acrescentarItem(lista, texto) {
      const problema = validarItem(texto)
      if (problema) return problema
      return mexer(
        cliente.from('lista_itens').insert({ lista_id: lista.id, texto: texto.trim() }).select('id'),
        'Não foi possível guardar. Tenta outra vez.',
      )
    },

    alternarItem: (item) =>
      mexer(
        cliente.from('lista_itens').update({ feito: !item.feito }).eq('id', item.id).select('id'),
        'Não foi possível guardar. Tenta outra vez.',
      ),

    apagarItem: (item) =>
      mexer(
        cliente.from('lista_itens').delete().eq('id', item.id).select('id'),
        'Não foi possível apagar. Tenta outra vez.',
      ),
  }

  return [estado, acoes]
}
