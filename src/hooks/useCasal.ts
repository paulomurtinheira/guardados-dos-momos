import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import {
  casalDaLinha,
  marcosParaLinha,
  type Casal,
  type LinhaCasal,
  type Marcos,
  type Membro,
} from '../lib/casal'
import { mensagemDeErro } from '../lib/erros'

export type EstadoCasal =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'sem-casal' }
  /** `eu` é o id (de `membros`) da pessoa que está a usar este telemóvel. */
  | { tipo: 'pronto'; casal: Casal; membros: Membro[]; eu: string | null }

export type ResultadoCriar = { codigo: string } | { erro: string }

export interface AcoesCasal {
  /**
   * Cria o casal e devolve o código. Não recarrega: quem chama mostra primeiro o código
   * e só depois chama `recarregar` para entrar na app.
   */
  criarCasal: (nome: string) => Promise<ResultadoCriar>
  entrarCasal: (codigo: string, nome: string) => Promise<string | null>
  guardarDatas: (marcos: Marcos) => Promise<string | null>
  recarregar: () => Promise<void>
}

/**
 * O casal de quem está a usar a app. As regras de acesso da base de dados garantem
 * que só se recebe o próprio casal. As ações devolvem uma mensagem de erro, ou null se correu bem.
 */
export function useCasal(cliente: SupabaseClient): [EstadoCasal, AcoesCasal] {
  const [estado, setEstado] = useState<EstadoCasal>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const [casais, membros, aparelhos] = await Promise.all([
      cliente.from('casais').select('id, codigo_convite, conhecemos, namoro').maybeSingle<LinhaCasal>(),
      cliente.from('membros').select('id, nome').order('criado_em'),
      cliente.from('aparelhos').select('membro_id').maybeSingle<{ membro_id: string }>(),
    ])

    const falha = casais.error ?? membros.error ?? aparelhos.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
    } else if (!casais.data) {
      setEstado({ tipo: 'sem-casal' })
    } else {
      setEstado({
        tipo: 'pronto',
        casal: casalDaLinha(casais.data),
        membros: (membros.data ?? []).map((m) => ({ id: m.id, nome: m.nome })),
        eu: aparelhos.data?.membro_id ?? null,
      })
    }
  }, [cliente])

  useEffect(() => {
    void recarregar()
    // Voltar à app (ex.: depois de a outra pessoa ter entrado ou mudado as datas)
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

  const acoes: AcoesCasal = {
    recarregar,

    async criarCasal(nome) {
      const { data, error } = await cliente.rpc('criar_casal', { p_nome: nome.trim() })
      if (error) return { erro: mensagemDeErro(error) }
      return { codigo: String(data) }
    },

    async entrarCasal(codigo, nome) {
      const { error } = await cliente.rpc('entrar_casal', { p_codigo: codigo, p_nome: nome.trim() })
      if (error) return mensagemDeErro(error)
      await recarregar()
      return null
    },

    async guardarDatas(marcos) {
      if (estado.tipo !== 'pronto') return 'Ainda a carregar. Tenta outra vez.'
      // .select() devolve as linhas alteradas: vazio quer dizer que nada foi guardado
      const { data, error } = await cliente
        .from('casais')
        .update(marcosParaLinha(marcos))
        .eq('id', estado.casal.id)
        .select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}
