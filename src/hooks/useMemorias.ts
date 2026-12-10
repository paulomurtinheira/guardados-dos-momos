import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { mensagemDeErro } from '../lib/erros'
import {
  colunasMemoria,
  MAX_FOTOS,
  memoriasDasLinhas,
  type DadosMemoria,
  type FotoMemoria,
  type LinhaFotoMemoria,
  type LinhaMemoria,
  type Memoria,
} from '../lib/memorias'

export type EstadoMemorias =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; memorias: Memoria[] }

export interface AcoesMemorias {
  /**
   * Cria (sem `atual`) ou atualiza uma memória. `novas` são fotos já reduzidas (ver lib/foto);
   * `removidas` são fotos que a memória já tinha e se tiram. Devolve uma mensagem de erro, ou null.
   */
  guardar: (
    dados: DadosMemoria,
    novas: Blob[],
    removidas: FotoMemoria[],
    atual?: Memoria,
  ) => Promise<string | null>
  apagar: (memoria: Memoria) => Promise<string | null>
  recarregar: () => Promise<void>
}

const BUCKET = 'memorias'
/** Os endereços das fotos são temporários. Pedem-se de novo passada esta fração da validade. */
const VALIDADE_SEGUNDOS = 3600
const RENOVAR_APOS_MS = 40 * 60 * 1000

/** As memórias do casal, as suas fotos e os endereços temporários das fotos. */
export function useMemorias(
  cliente: SupabaseClient,
  casalId: string,
): [EstadoMemorias, Record<string, string>, AcoesMemorias] {
  const [estado, setEstado] = useState<EstadoMemorias>({ tipo: 'a-carregar' })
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
    const [memorias, fotos] = await Promise.all([
      cliente.from('memorias').select('id, titulo, texto, dia, criado_em').returns<LinhaMemoria[]>(),
      cliente.from('memoria_fotos').select('id, memoria_id, caminho, ordem').returns<LinhaFotoMemoria[]>(),
    ])

    const falha = memorias.error ?? fotos.error
    if (falha) {
      const mensagem = mensagemDeErro(falha)
      // Se já havia dados, mantê-los: uma falha de rede ao voltar à app não deve apagar o ecrã
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }

    const lista = memoriasDasLinhas(memorias.data ?? [], fotos.data ?? [])
    setEstado({ tipo: 'pronto', memorias: lista })
    await assinarFotos(lista.flatMap((m) => m.fotos.map((f) => f.caminho)))
  }, [cliente, assinarFotos])

  useEffect(() => {
    void recarregar()
    // Voltar à app (ex.: depois de a outra pessoa ter acrescentado uma memória)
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

  const removerFicheiros = useCallback(
    async (caminhos: string[]) => {
      // Se falhar fica um ficheiro esquecido (umas centenas de KB): não vale a pena incomodar
      if (caminhos.length > 0) await cliente.storage.from(BUCKET).remove(caminhos)
    },
    [cliente],
  )

  const acoes: AcoesMemorias = {
    recarregar,

    async guardar(dados, novas, removidas, atual) {
      const colunas = colunasMemoria(dados)
      const idsRemovidos = new Set(removidas.map((f) => f.id))
      const ficam = (atual?.fotos ?? []).filter((f) => !idsRemovidos.has(f.id))
      if (ficam.length + novas.length > MAX_FOTOS) return `No máximo ${MAX_FOTOS} fotos por memória.`

      // 1. Enviar as fotos novas primeiro, para nunca haver uma memória a apontar para uma foto que não existe
      const enviadas: string[] = []
      for (const foto of novas) {
        const caminho = `${casalId}/${crypto.randomUUID()}.jpg`
        const envio = await cliente.storage.from(BUCKET).upload(caminho, foto, { contentType: 'image/jpeg' })
        if (envio.error) {
          await removerFicheiros(enviadas)
          return mensagemDeErro(envio.error)
        }
        enviadas.push(caminho)
      }

      // 2. Guardar a memória
      const resposta = atual
        ? await cliente.from('memorias').update(colunas).eq('id', atual.id).select('id')
        : await cliente.from('memorias').insert(colunas).select('id')
      if (resposta.error || !resposta.data || resposta.data.length === 0) {
        await removerFicheiros(enviadas)
        return resposta.error ? mensagemDeErro(resposta.error) : 'Não foi possível guardar. Tenta outra vez.'
      }
      const memoriaId = resposta.data[0].id as string

      // 3. Tirar as fotos removidas e ligar as novas aos lugares livres (0 a 5)
      if (idsRemovidos.size > 0) {
        const tiradas = await cliente.from('memoria_fotos').delete().in('id', [...idsRemovidos])
        if (tiradas.error) {
          await removerFicheiros(enviadas)
          return mensagemDeErro(tiradas.error)
        }
      }
      if (enviadas.length > 0) {
        const ocupados = new Set(ficam.map((f) => f.ordem))
        const livres = Array.from({ length: MAX_FOTOS }, (_, i) => i).filter((i) => !ocupados.has(i))
        const linhas = enviadas.map((caminho, i) => ({ memoria_id: memoriaId, caminho, ordem: livres[i] }))
        const ligadas = await cliente.from('memoria_fotos').insert(linhas)
        if (ligadas.error) {
          await removerFicheiros(enviadas)
          await recarregar()
          return `A memória ficou guardada, mas as fotos não. ${mensagemDeErro(ligadas.error)}`
        }
      }

      // 4. Os ficheiros das fotos removidas já não servem
      await removerFicheiros(removidas.map((f) => f.caminho))
      await recarregar()
      return null
    },

    async apagar(memoria) {
      const { data, error } = await cliente.from('memorias').delete().eq('id', memoria.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await removerFicheiros(memoria.fotos.map((f) => f.caminho))
      await recarregar()
      return null
    },
  }

  return [estado, urls, acoes]
}
