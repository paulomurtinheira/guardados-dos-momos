import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import {
  colunasPresente,
  presenteDaLinha,
  type DadosPresente,
  type LinhaPresente,
  type Presente,
} from '../lib/presentes'

export type EstadoPresentes =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | {
      tipo: 'pronto'
      presentes: Presente[]
      /** Ids dos presentes que EU reservei. A base só devolve as minhas reservas, nunca as do outro. */
      reservados: Set<string>
    }

export interface AcoesPresentes {
  /** Cria (sem `atual`) ou atualiza um presente. Devolve uma mensagem de erro, ou null se correu bem. */
  guardar: (dados: DadosPresente, atual?: Presente) => Promise<string | null>
  apagar: (presente: Presente) => Promise<string | null>
  marcarRecebido: (presente: Presente, recebido: boolean) => Promise<string | null>
  /** "Vou oferecer": segredo para o dono do presente. */
  reservar: (presente: Presente, reservar: boolean) => Promise<string | null>
  recarregar: () => Promise<void>
}

/** Os presentes do casal e as reservas feitas por esta pessoa. */
export function usePresentes(cliente: SupabaseClient): [EstadoPresentes, AcoesPresentes] {
  const [estado, setEstado] = useState<EstadoPresentes>({ tipo: 'a-carregar' })

  const recarregar = useCallback(async () => {
    const [presentes, reservas] = await Promise.all([
      cliente
        .from('presentes')
        .select('id, dono_id, titulo, link, nota, recebido_em, criado_em')
        .returns<LinhaPresente[]>(),
      cliente.from('presente_reservas').select('presente_id'),
    ])

    const falha = presentes.error ?? reservas.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }

    setEstado({
      tipo: 'pronto',
      presentes: (presentes.data ?? []).map(presenteDaLinha),
      reservados: new Set((reservas.data ?? []).map((r) => r.presente_id as string)),
    })
  }, [cliente])

  useEffect(() => {
    void recarregar()
    // Voltar à app (ex.: depois de a outra pessoa ter acrescentado um presente)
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

  const acoes: AcoesPresentes = {
    recarregar,

    async guardar(dados, atual) {
      const colunas = colunasPresente(dados)
      const resposta = atual
        ? await cliente.from('presentes').update(colunas).eq('id', atual.id).select('id')
        : await cliente.from('presentes').insert(colunas).select('id')
      if (resposta.error) return mensagemDeErro(resposta.error)
      if (!resposta.data || resposta.data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async apagar(presente) {
      const { data, error } = await cliente.from('presentes').delete().eq('id', presente.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async marcarRecebido(presente, recebido) {
      const { data, error } = await cliente
        .from('presentes')
        .update({ recebido_em: recebido ? new Date().toISOString() : null })
        .eq('id', presente.id)
        .select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async reservar(presente, reservar) {
      const { error } = reservar
        ? await cliente.from('presente_reservas').insert({ presente_id: presente.id })
        : await cliente.from('presente_reservas').delete().eq('presente_id', presente.id)
      if (error) return mensagemDeErro(error)
      await recarregar()
      return null
    },
  }

  return [estado, acoes]
}
