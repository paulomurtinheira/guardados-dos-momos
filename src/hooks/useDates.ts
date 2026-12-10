import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  colunasParaGuardar,
  dateDaLinha,
  type DadosDate,
  type DateCasal,
  type LinhaDate,
} from '../lib/dates'
import { mensagemDeErro } from '../lib/erros'
import { ehTier, type Tier } from '../lib/tiers'

export type EstadoDates =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | {
      tipo: 'pronto'
      dates: DateCasal[]
      /** date id -> (pessoa id -> tier) */
      tiers: Record<string, Record<string, Tier>>
    }

/**
 * Foto de um date: `undefined` deixa como está, `null` tira a foto, um ficheiro troca-a
 * (já reduzido, ver lib/foto).
 */
export type MudancaFoto = Blob | null | undefined

export interface AcoesDates {
  /** Cria (sem id) ou atualiza um date. Devolve uma mensagem de erro, ou null se correu bem. */
  guardar: (dados: DadosDate, foto: MudancaFoto, atual?: DateCasal) => Promise<string | null>
  apagar: (date: DateCasal) => Promise<string | null>
  definirTier: (dateId: string, tier: Tier) => Promise<string | null>
  recarregar: () => Promise<void>
}

const BUCKET = 'dates'
/** Os endereços das fotos são temporários. Pedem-se de novo passada esta fração da validade. */
const VALIDADE_SEGUNDOS = 3600
const RENOVAR_APOS_MS = 40 * 60 * 1000

/**
 * Os dates do casal, as tiers de cada pessoa e os endereços das fotos.
 * As regras de acesso da base de dados garantem que só se recebe o próprio casal.
 */
export function useDates(
  cliente: SupabaseClient,
  casalId: string,
  eu: string | null,
): [EstadoDates, Record<string, string>, AcoesDates] {
  const [estado, setEstado] = useState<EstadoDates>({ tipo: 'a-carregar' })
  const [urls, setUrls] = useState<Record<string, string>>({})
  const pedidas = useRef<Record<string, number>>({})

  const assinarFotos = useCallback(
    async (caminhos: string[]) => {
      const agora = Date.now()
      const novos = caminhos.filter((c) => !(c in pedidas.current) || agora - pedidas.current[c] > RENOVAR_APOS_MS)
      if (novos.length === 0) return
      const { data } = await cliente.storage.from(BUCKET).createSignedUrls(novos, VALIDADE_SEGUNDOS)
      if (!data) return
      const recebidas: Record<string, string> = {}
      for (const item of data) {
        if (item.path && item.signedUrl) {
          recebidas[item.path] = item.signedUrl
          pedidas.current[item.path] = agora
        }
      }
      setUrls((atuais) => ({ ...atuais, ...recebidas }))
    },
    [cliente],
  )

  const recarregar = useCallback(async () => {
    const [dates, tiers] = await Promise.all([
      cliente
        .from('dates')
        .select('id, titulo, local, nota, estado, quando, foto, criado_em')
        .returns<LinhaDate[]>(),
      cliente.from('date_tiers').select('date_id, membro_id, tier'),
    ])

    const falha = dates.error ?? tiers.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }

    const porDate: Record<string, Record<string, Tier>> = {}
    for (const linha of tiers.data ?? []) {
      if (!ehTier(linha.tier)) continue
      ;(porDate[linha.date_id] ??= {})[linha.membro_id] = linha.tier
    }
    const lista = (dates.data ?? []).map(dateDaLinha)
    setEstado({ tipo: 'pronto', dates: lista, tiers: porDate })
    await assinarFotos(lista.flatMap((d) => (d.foto ? [d.foto] : [])))
  }, [cliente, assinarFotos])

  useEffect(() => {
    void recarregar()
    // Voltar à app (ex.: depois de a outra pessoa ter acrescentado um date)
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

  const remover = useCallback(
    async (caminho: string | null) => {
      // Se falhar fica um ficheiro esquecido (uns KB): não vale a pena incomodar quem usa a app
      if (caminho) await cliente.storage.from(BUCKET).remove([caminho])
    },
    [cliente],
  )

  const acoes: AcoesDates = {
    recarregar,

    async guardar(dados, foto, atual) {
      const colunas = colunasParaGuardar(dados)

      // 1. Enviar a foto nova primeiro, para o date nunca apontar para uma foto que não existe
      let caminhoNovo: string | null = null
      if (foto) {
        caminhoNovo = `${casalId}/${crypto.randomUUID()}.jpg`
        const envio = await cliente.storage
          .from(BUCKET)
          .upload(caminhoNovo, foto, { contentType: 'image/jpeg' })
        if (envio.error) return mensagemDeErro(envio.error)
      }
      const caminhoFinal = foto ? caminhoNovo : foto === null ? null : (atual?.foto ?? null)

      // 2. Guardar o date
      const resposta = atual
        ? await cliente
            .from('dates')
            .update({ ...colunas, foto: caminhoFinal })
            .eq('id', atual.id)
            .select('id')
        : await cliente
            .from('dates')
            .insert({ ...colunas, foto: caminhoFinal })
            .select('id')
      if (resposta.error || !resposta.data || resposta.data.length === 0) {
        await remover(caminhoNovo) // não deixar a foto nova sem date
        return resposta.error ? mensagemDeErro(resposta.error) : 'Não foi possível guardar. Tenta outra vez.'
      }

      // 3. A foto antiga já não serve
      if (atual?.foto && atual.foto !== caminhoFinal) await remover(atual.foto)
      await recarregar()
      return null
    },

    async apagar(date) {
      const { data, error } = await cliente.from('dates').delete().eq('id', date.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await remover(date.foto)
      await recarregar()
      return null
    },

    async definirTier(dateId, tier) {
      if (!eu) return 'Ainda a carregar. Tenta outra vez.'
      // Não se usa "upsert": reescreveria também date_id e membro_id, e a base só deixa mudar a tier
      const atualizada = await cliente
        .from('date_tiers')
        .update({ tier })
        .eq('date_id', dateId)
        .eq('membro_id', eu)
        .select('tier')
      if (atualizada.error) return mensagemDeErro(atualizada.error)
      if (!atualizada.data || atualizada.data.length === 0) {
        const criada = await cliente
          .from('date_tiers')
          .insert({ date_id: dateId, membro_id: eu, tier })
        if (criada.error) return mensagemDeErro(criada.error)
      }
      await recarregar()
      return null
    },
  }

  return [estado, urls, acoes]
}
