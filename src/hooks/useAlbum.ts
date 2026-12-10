import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useRef, useState } from 'react'
import { fotoAlbumDaLinha, ordenarAlbum, type FotoAlbum, type LinhaFotoAlbum } from '../lib/album'
import { paraIso, type Dia } from '../lib/datas'
import { mensagemDeErro } from '../lib/erros'
import { useCarregarEAoVoltar } from './useAoVoltar'

export type EstadoAlbum =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; fotos: FotoAlbum[] }

export interface AcoesAlbum {
  /** Envia fotos já reduzidas (ver lib/foto). Devolve uma mensagem de erro, ou null. */
  acrescentar: (fotos: Blob[], dia: Dia, sitio: string, legenda: string) => Promise<string | null>
  editar: (foto: FotoAlbum, legenda: string, sitio: string) => Promise<string | null>
  apagar: (foto: FotoAlbum) => Promise<string | null>
  recarregar: () => Promise<void>
}

// As fotos soltas vão para o mesmo bucket privado das memórias (mesma pasta do casal)
const BUCKET = 'memorias'
const VALIDADE_SEGUNDOS = 3600
const RENOVAR_APOS_MS = 40 * 60 * 1000

/** O álbum de fotos soltas do casal e os endereços temporários das fotos. */
export function useAlbum(
  cliente: SupabaseClient,
  casalId: string,
): [EstadoAlbum, Record<string, string>, AcoesAlbum] {
  const [estado, setEstado] = useState<EstadoAlbum>({ tipo: 'a-carregar' })
  const [urls, setUrls] = useState<Record<string, string>>({})
  const pedidas = useRef<Record<string, number>>({})

  const assinar = useCallback(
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
    const { data, error } = await cliente
      .from('album_fotos')
      .select('id, caminho, legenda, sitio, dia, criado_em')
      .returns<LinhaFotoAlbum[]>()
    if (error) {
      const mensagem = mensagemDeErro(error)
      setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'erro', mensagem }))
      return
    }
    const fotos = ordenarAlbum((data ?? []).flatMap((l) => fotoAlbumDaLinha(l) ?? []))
    setEstado({ tipo: 'pronto', fotos })
    await assinar(fotos.map((f) => f.caminho))
  }, [cliente, assinar])

  useCarregarEAoVoltar(recarregar)

  const acoes: AcoesAlbum = {
    recarregar,

    async acrescentar(fotos, dia, sitio, legenda) {
      const enviadas: string[] = []
      for (const foto of fotos) {
        const caminho = `${casalId}/${crypto.randomUUID()}.jpg`
        const envio = await cliente.storage.from(BUCKET).upload(caminho, foto, { contentType: 'image/jpeg' })
        if (envio.error) {
          if (enviadas.length > 0) await cliente.storage.from(BUCKET).remove(enviadas)
          return mensagemDeErro(envio.error)
        }
        enviadas.push(caminho)
      }
      const linhas = enviadas.map((caminho) => ({
        caminho,
        dia: paraIso(dia),
        sitio: sitio.trim() === '' ? null : sitio.trim(),
        legenda: legenda.trim() === '' ? null : legenda.trim(),
      }))
      const { error } = await cliente.from('album_fotos').insert(linhas)
      if (error) {
        await cliente.storage.from(BUCKET).remove(enviadas)
        return mensagemDeErro(error)
      }
      await recarregar()
      return null
    },

    async editar(foto, legenda, sitio) {
      const { data, error } = await cliente
        .from('album_fotos')
        .update({
          legenda: legenda.trim() === '' ? null : legenda.trim(),
          sitio: sitio.trim() === '' ? null : sitio.trim(),
        })
        .eq('id', foto.id)
        .select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível guardar. Tenta outra vez.'
      await recarregar()
      return null
    },

    async apagar(foto) {
      const { data, error } = await cliente.from('album_fotos').delete().eq('id', foto.id).select('id')
      if (error) return mensagemDeErro(error)
      if (!data || data.length === 0) return 'Não foi possível apagar. Tenta outra vez.'
      await cliente.storage.from(BUCKET).remove([foto.caminho])
      await recarregar()
      return null
    },
  }

  return [estado, urls, acoes]
}
