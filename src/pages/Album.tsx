import type { SupabaseClient } from '@supabase/supabase-js'
import { useRef, useState, type ChangeEvent } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { Foto } from '../components/Foto'
import { useAlbum } from '../hooks/useAlbum'
import { useHoje } from '../hooks/useHoje'
import { doSitio, sitiosDoAlbum, type FotoAlbum } from '../lib/album'
import { reduzirFoto } from '../lib/foto'
import { formatarData } from '../lib/texto'

interface AlbumProps {
  cliente: SupabaseClient
  casalId: string
  aoVoltar?: () => void
}

export function Album({ cliente, casalId, aoVoltar }: AlbumProps) {
  const [estado, urls, acoes] = useAlbum(cliente, casalId)
  const hoje = useHoje()
  const [sitio, setSitio] = useState('')
  const [legenda, setLegenda] = useState('')
  const [filtro, setFiltro] = useState<string | null>(null)
  const [aberta, setAberta] = useState<FotoAlbum | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const fotos = estado.tipo === 'pronto' ? estado.fotos : []

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const ficheiros = Array.from(e.target.files ?? []).slice(0, 10)
    e.target.value = ''
    if (ficheiros.length === 0) return
    setErro(null)
    setAEnviar(true)
    try {
      const reduzidas: Blob[] = []
      for (const f of ficheiros) reduzidas.push(await reduzirFoto(f))
      const falha = await acoes.acrescentar(reduzidas, hoje, sitio, legenda)
      if (falha) setErro(falha)
      else {
        setSitio('')
        setLegenda('')
      }
    } catch {
      setErro('Não consegui usar uma das fotos. Tenta outra.')
    }
    setAEnviar(false)
  }

  const visiveis = doSitio(fotos, filtro)

  if (aberta) {
    return (
      <VerFoto
        foto={aberta}
        url={urls[aberta.caminho]}
        aoFechar={() => setAberta(null)}
        aoGuardar={async (l, s) => {
          const falha = await acoes.editar(aberta, l, s)
          if (!falha) setAberta(null)
          return falha
        }}
        aoApagar={async () => {
          const falha = await acoes.apagar(aberta)
          if (!falha) setAberta(null)
          return falha
        }}
      />
    )
  }

  return (
    <Ecra titulo="Álbum" subtitulo="Fotos soltas, com o sítio onde foram" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <div className="formulario">
        <label className="campo">
          <span>Sítio (opcional)</span>
          <input type="text" value={sitio} maxLength={60} placeholder="Cascais" onChange={(e) => setSitio(e.target.value)} />
        </label>
        <label className="campo">
          <span>Legenda (opcional)</span>
          <input type="text" value={legenda} maxLength={100} onChange={(e) => setLegenda(e.target.value)} />
        </label>
        <input ref={entrada} type="file" accept="image/*" multiple hidden onChange={(e) => void escolher(e)} />
        <button type="button" className="botao" disabled={aEnviar} onClick={() => entrada.current?.click()}>
          {aEnviar ? 'A enviar…' : '+ Acrescentar fotos'}
        </button>
        <Erro texto={erro} />
      </div>

      {sitiosDoAlbum(fotos).length > 0 && (
        <div className="alternar" role="group" aria-label="Sítios">
          <button type="button" aria-pressed={filtro === null} onClick={() => setFiltro(null)}>
            Todas
          </button>
          {sitiosDoAlbum(fotos).map((s) => (
            <button key={s.nome} type="button" aria-pressed={filtro?.toLowerCase() === s.nome.toLowerCase()} onClick={() => setFiltro(filtro === s.nome ? null : s.nome)}>
              📍 {s.nome} ({s.fotos})
            </button>
          ))}
        </div>
      )}

      {fotos.length === 0 ? (
        <Vazio icone="📷" texto="O álbum está vazio. Acrescentem as primeiras fotos." />
      ) : (
        <ul className="album-grelha">
          {visiveis.map((f) => (
            <li key={f.id}>
              <button type="button" className="album-foto" onClick={() => setAberta(f)} aria-label={f.legenda ?? `Foto de ${formatarData(f.dia)}`}>
                <Foto url={urls[f.caminho]} titulo={f.legenda ?? 'Foto do álbum'} icone="📷" className="album-imagem" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Ecra>
  )
}

function VerFoto({
  foto,
  url,
  aoFechar,
  aoGuardar,
  aoApagar,
}: {
  foto: FotoAlbum
  url?: string
  aoFechar: () => void
  aoGuardar: (legenda: string, sitio: string) => Promise<string | null>
  aoApagar: () => Promise<string | null>
}) {
  const [legenda, setLegenda] = useState(foto.legenda ?? '')
  const [sitio, setSitio] = useState(foto.sitio ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [aConfirmar, setAConfirmar] = useState(false)

  return (
    <section>
      <button type="button" className="botao-texto voltar" onClick={aoFechar}>
        ← Voltar
      </button>
      <Foto url={url} titulo={foto.legenda ?? 'Foto do álbum'} icone="📷" className="album-grande" />
      <p className="date-detalhe">{formatarData(foto.dia)}</p>
      <div className="formulario">
        <label className="campo">
          <span>Sítio</span>
          <input type="text" value={sitio} maxLength={60} onChange={(e) => setSitio(e.target.value)} />
        </label>
        <label className="campo">
          <span>Legenda</span>
          <input type="text" value={legenda} maxLength={100} onChange={(e) => setLegenda(e.target.value)} />
        </label>
        <Erro texto={erro} />
        <button type="button" className="botao" onClick={async () => setErro(await aoGuardar(legenda, sitio))}>
          Guardar
        </button>
        {aConfirmar ? (
          <div className="presente-acoes">
            <span className="date-detalhe">Apagar esta foto?</span>
            <button type="button" className="chip" onClick={async () => setErro(await aoApagar())}>
              Sim, apagar
            </button>
            <button type="button" className="chip" onClick={() => setAConfirmar(false)}>
              Não
            </button>
          </div>
        ) : (
          <button type="button" className="botao-texto" onClick={() => setAConfirmar(true)}>
            Apagar foto
          </button>
        )}
      </div>
    </section>
  )
}
