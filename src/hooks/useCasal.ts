import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  casalDaLinha,
  marcosParaLinha,
  type Casal,
  type LinhaCasal,
  type Marcos,
  type Membro,
} from '../lib/casal'
import { nomeDoAparelho, validarNome } from '../lib/aparelhos'
import { mensagemDeErro } from '../lib/erros'
import { esquecerCasal, lembrarCasal, lerCasalLembrado } from '../lib/lembrar'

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
  /** Muda o nome e o emoji da pessoa que está a usar este aparelho. */
  guardarPerfil: (nome: string, avatar: string | null) => Promise<string | null>
  recarregar: () => Promise<void>
}

/**
 * O casal de quem está a usar a app. As regras de acesso da base de dados garantem
 * que só se recebe o próprio casal. As ações devolvem uma mensagem de erro, ou null se correu bem.
 */
export function useCasal(cliente: SupabaseClient): [EstadoCasal, AcoesCasal] {
  const [estado, setEstado] = useState<EstadoCasal>({ tipo: 'a-carregar' })
  // A recuperação automática só se tenta uma vez por abertura da app
  const jaTentouRecuperar = useRef(false)
  // Regista este aparelho (nome e "visto agora") uma vez por abertura da app
  const jaRegistouAparelho = useRef(false)

  const recarregar = useCallback(async function carregar(): Promise<void> {
    const [casais, membros, aparelhos] = await Promise.all([
      cliente.from('casais').select('id, codigo_convite, conhecemos, namoro').maybeSingle<LinhaCasal>(),
      cliente.from('membros').select('id, nome, avatar').order('criado_em'),
      cliente.from('aparelhos').select('membro_id, nome').maybeSingle<{ membro_id: string; nome: string | null }>(),
    ])

    const falha = casais.error ?? membros.error ?? aparelhos.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
    } else if (!casais.data) {
      // Sessão perdida (o iPhone pode fechar a app a meio de a renovar): se este telemóvel se
      // lembra do código e do nome, entra outra vez sozinho em vez de pedir o código.
      const lembrado = lerCasalLembrado(localStorage)
      if (lembrado && !jaTentouRecuperar.current) {
        jaTentouRecuperar.current = true
        const { error } = await cliente.rpc('entrar_casal', {
          p_codigo: lembrado.codigo,
          p_nome: lembrado.nome,
        })
        if (!error) return carregar()
        // O código ou o nome já não servem (casal apagado, por exemplo): deixar de insistir
        esquecerCasal(localStorage)
      }
      setEstado({ tipo: 'sem-casal' })
    } else {
      const eu = aparelhos.data?.membro_id ?? null
      const meuNome = (membros.data ?? []).find((m) => m.id === eu)?.nome
      if (meuNome) lembrarCasal(localStorage, { codigo: casais.data.codigo_convite, nome: meuNome })
      if (aparelhos.data && !jaRegistouAparelho.current) {
        jaRegistouAparelho.current = true
        const instalada = window.matchMedia('(display-mode: standalone)').matches
        // Só dá nome ao aparelho se ainda não tem (a pessoa pode tê-lo mudado)
        const nome = aparelhos.data.nome ? null : nomeDoAparelho(navigator.userAgent, instalada)
        // O pedido do Supabase só parte quando se espera por ele (.then); falhar aqui não importa
        void cliente.rpc('registar_aparelho', { p_nome: nome }).then(() => undefined)
      }
      setEstado({
        tipo: 'pronto',
        casal: casalDaLinha(casais.data),
        membros: (membros.data ?? []).map((m) => ({ id: m.id, nome: m.nome, avatar: m.avatar ?? null })),
        eu,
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
      lembrarCasal(localStorage, { codigo: String(data), nome })
      return { codigo: String(data) }
    },

    async entrarCasal(codigo, nome) {
      const { error } = await cliente.rpc('entrar_casal', { p_codigo: codigo, p_nome: nome.trim() })
      if (error) return mensagemDeErro(error)
      lembrarCasal(localStorage, { codigo, nome })
      await recarregar()
      return null
    },

    async guardarPerfil(nome, avatar) {
      if (estado.tipo !== 'pronto' || !estado.eu) return 'Ainda a carregar. Tenta outra vez.'
      const problema = validarNome(nome)
      if (problema) return problema
      const { data, error } = await cliente
        .from('membros')
        .update({ nome: nome.trim(), avatar })
        .eq('id', estado.eu)
        .select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      // O nome serve para recuperar o lugar neste telemóvel: manter o que está guardado em dia
      lembrarCasal(localStorage, { codigo: estado.casal.codigoConvite, nome })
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
