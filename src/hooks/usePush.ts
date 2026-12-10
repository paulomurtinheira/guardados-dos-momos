import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import { chaveParaBytes, lerAmbiente, linhaDaSubscricao, suporteDeAvisos } from '../lib/push'

const CHAVE_PUBLICA = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type EstadoAvisos =
  | { tipo: 'a-verificar' }
  | { tipo: 'nao-suportado' }
  | { tipo: 'instalar-primeiro' }
  | { tipo: 'bloqueado' }
  | { tipo: 'desligado' }
  | { tipo: 'ligado'; novidades: boolean }

export interface AcoesAvisos {
  /** Pede licença ao telemóvel e liga os avisos. Devolve uma mensagem de erro, ou null. */
  ligar: () => Promise<string | null>
  desligar: () => Promise<string | null>
  mudarNovidades: (ligadas: boolean) => Promise<string | null>
}

/** O service worker pronto, ou null se não houver (por exemplo, em desenvolvimento). */
async function registoPronto(): Promise<ServiceWorkerRegistration | null> {
  const espera = new Promise<null>((resolver) => setTimeout(() => resolver(null), 5000))
  return Promise.race([navigator.serviceWorker.ready, espera])
}

/** Os avisos deste telemóvel: pedir licença, subscrever e guardar na base de dados. */
export function usePush(cliente: SupabaseClient): [EstadoAvisos, AcoesAvisos] {
  const [estado, setEstado] = useState<EstadoAvisos>({ tipo: 'a-verificar' })

  useEffect(() => {
    let ativo = true
    const definir = (novo: EstadoAvisos) => {
      if (ativo) setEstado(novo)
    }

    async function verificar() {
      const suporte = suporteDeAvisos(lerAmbiente())
      if (suporte !== 'disponivel' || !CHAVE_PUBLICA) {
        return definir({ tipo: suporte === 'instalar-primeiro' ? 'instalar-primeiro' : 'nao-suportado' })
      }
      if (Notification.permission === 'denied') return definir({ tipo: 'bloqueado' })
      if (Notification.permission !== 'granted') return definir({ tipo: 'desligado' })

      const registo = await registoPronto()
      if (!registo) return definir({ tipo: 'nao-suportado' })
      const sub = await registo.pushManager.getSubscription()
      const linha = sub ? linhaDaSubscricao(sub.toJSON()) : null
      if (!linha) return definir({ tipo: 'desligado' })

      const { data } = await cliente
        .from('subscricoes_push')
        .select('novidades')
        .eq('endpoint', linha.endpoint)
        .maybeSingle<{ novidades: boolean }>()
      if (data) return definir({ tipo: 'ligado', novidades: data.novidades })

      // O telemóvel tem licença mas a base de dados não o conhece (por exemplo, depois de
      // voltar a entrar no casal): regista-o outra vez
      const { error } = await cliente.from('subscricoes_push').insert(linha)
      definir(error ? { tipo: 'desligado' } : { tipo: 'ligado', novidades: true })
    }

    void verificar().catch(() => definir({ tipo: 'nao-suportado' }))
    return () => {
      ativo = false
    }
  }, [cliente])

  const ligar = useCallback(async (): Promise<string | null> => {
    if (!CHAVE_PUBLICA) return 'Os avisos ainda não estão configurados.'
    try {
      // Tem de ser o primeiro passo: o iPhone só mostra o pedido de licença logo a seguir ao toque
      const licenca = await Notification.requestPermission()
      if (licenca === 'denied') {
        setEstado({ tipo: 'bloqueado' })
        return null
      }
      if (licenca !== 'granted') return 'Sem a tua licença não dá para enviar avisos.'

      const registo = await registoPronto()
      if (!registo) return 'A app ainda não está pronta para avisos. Fecha-a, abre-a outra vez e tenta de novo.'
      const sub =
        (await registo.pushManager.getSubscription()) ??
        (await registo.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: chaveParaBytes(CHAVE_PUBLICA),
        }))
      const linha = linhaDaSubscricao(sub.toJSON())
      if (!linha) return 'Não foi possível ligar os avisos. Tenta outra vez.'

      // Sem "upsert": a base de dados só deixa a pessoa criar e mudar as novidades
      await cliente.from('subscricoes_push').delete().eq('endpoint', linha.endpoint)
      const { error } = await cliente.from('subscricoes_push').insert(linha)
      if (error) return mensagemDeErro(error)
      setEstado({ tipo: 'ligado', novidades: true })
      return null
    } catch {
      return 'Não foi possível ligar os avisos. Tenta outra vez.'
    }
  }, [cliente])

  const desligar = useCallback(async (): Promise<string | null> => {
    try {
      const registo = await registoPronto()
      const sub = await registo?.pushManager.getSubscription()
      if (sub) {
        const { error } = await cliente.from('subscricoes_push').delete().eq('endpoint', sub.endpoint)
        if (error) return mensagemDeErro(error)
        await sub.unsubscribe()
      }
      setEstado({ tipo: 'desligado' })
      return null
    } catch {
      return 'Não foi possível desligar os avisos. Tenta outra vez.'
    }
  }, [cliente])

  const mudarNovidades = useCallback(
    async (ligadas: boolean): Promise<string | null> => {
      try {
        const registo = await registoPronto()
        const sub = await registo?.pushManager.getSubscription()
        if (!sub) return 'Não foi possível mudar. Tenta outra vez.'
        const { data, error } = await cliente
          .from('subscricoes_push')
          .update({ novidades: ligadas })
          .eq('endpoint', sub.endpoint)
          .select('id')
        if (error) return mensagemDeErro(error)
        if (!data || data.length === 0) return 'Não foi possível mudar. Tenta outra vez.'
        setEstado({ tipo: 'ligado', novidades: ligadas })
        return null
      } catch {
        return 'Não foi possível mudar. Tenta outra vez.'
      }
    },
    [cliente],
  )

  return [estado, { ligar, desligar, mudarNovidades }]
}
