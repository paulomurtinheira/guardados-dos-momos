import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { Ecra, Vazio } from '../components/Ecra'
import { useDates } from '../hooks/useDates'
import { useHoje } from '../hooks/useHoje'
import { useMemorias } from '../hooks/useMemorias'
import { useTabela, itensOuVazio } from '../hooks/useTabela'
import { fotoAlbumDaLinha, type FotoAlbum, type LinhaFotoAlbum } from '../lib/album'
import { anosDisponiveis, calcularBalanco } from '../lib/balanco'
import type { Casal } from '../lib/casal'
import { desejoDaLinha, type Desejo, type LinhaDesejo } from '../lib/desejos'
import { humorDaLinha, type Humor, type LinhaHumor } from '../lib/humor'
import { plural } from '../lib/texto'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

interface BalancoProps {
  cliente: SupabaseClient
  casal: Casal
  eu: string | null
  aoVoltar?: () => void
}

export function Balanco({ cliente, casal, eu, aoVoltar }: BalancoProps) {
  const [estadoMem] = useMemorias(cliente, casal.id)
  const [estadoDates, , ] = useDates(cliente, casal.id, eu)
  const [desejos] = useTabela<LinhaDesejo, Desejo>(cliente, 'desejos', 'id, titulo, categoria, feito_em, criado_em', desejoDaLinha)
  const [humores] = useTabela<LinhaHumor, Humor>(cliente, 'humores', 'id, membro_id, dia, emoji, nota', humorDaLinha)
  const [album] = useTabela<LinhaFotoAlbum, FotoAlbum>(cliente, 'album_fotos', 'id, caminho, legenda, sitio, dia, criado_em', fotoAlbumDaLinha)
  const hoje = useHoje()
  const [ano, setAno] = useState(hoje.ano)

  const carregando = estadoMem.tipo === 'a-carregar' || estadoDates.tipo === 'a-carregar'
  const falhou = estadoMem.tipo === 'erro' ? estadoMem.mensagem : estadoDates.tipo === 'erro' ? estadoDates.mensagem : null
  const memorias = estadoMem.tipo === 'pronto' ? estadoMem.memorias : []
  const dates = estadoDates.tipo === 'pronto' ? estadoDates.dates : []
  const tiers = estadoDates.tipo === 'pronto' ? estadoDates.tiers : {}

  const entrada = { ano, hoje, marcos: casal.marcos, memorias, dates, tiers, desejos: itensOuVazio(desejos), humores: itensOuVazio(humores), album: itensOuVazio(album) }
  const b = calcularBalanco(entrada)

  return (
    <Ecra
      titulo="O nosso ano"
      subtitulo="Um resumo do que viveram"
      aoVoltar={aoVoltar}
      estado={carregando ? { tipo: 'a-carregar' } : falhou ? { tipo: 'erro', mensagem: falhou } : { tipo: 'pronto' }}
    >
      <div className="alternar" role="group" aria-label="Ano">
        {anosDisponiveis(entrada).map((a) => (
          <button key={a} type="button" aria-pressed={ano === a} onClick={() => setAno(a)}>
            {a}
          </button>
        ))}
      </div>

      {b.vazio && b.diasJuntos === 0 ? (
        <Vazio icone="🗓️" texto={`Ainda não há nada guardado em ${ano}.`} />
      ) : (
        <div className="balanco">
          {b.diasJuntos > 0 && (
            <div className="cartao cor-rosa tilt-esq">
              <span className="cartao-rotulo">Juntos em {ano}</span>
              <span className="cartao-valor">{b.diasJuntos} {plural(b.diasJuntos, 'dia', 'dias')}</span>
            </div>
          )}
          <Numero cor="amarelo" rotulo="Memórias" valor={b.memorias} extra={b.fotos > 0 ? `${b.fotos} ${plural(b.fotos, 'foto', 'fotos')}` : undefined} />
          <Numero cor="menta" rotulo="Dates feitos" valor={b.datesFeitos} extra={b.melhorDate ? `Melhor: ${b.melhorDate.titulo} (${b.melhorDate.tier})` : undefined} />
          <Numero cor="lilas" rotulo="Desejos realizados" valor={b.desejosRealizados} />
          <Numero cor="pessego" rotulo="Fotos no álbum" valor={b.fotosSoltas} />
          {b.mesDeMaisMemorias && (
            <div className="cartao">
              <span className="cartao-rotulo">O mês com mais memórias</span>
              <span className="cartao-valor">
                {MESES[b.mesDeMaisMemorias.mes - 1]} ({b.mesDeMaisMemorias.memorias})
              </span>
            </div>
          )}
          {b.humorMaisFrequente && (
            <div className="cartao">
              <span className="cartao-rotulo">O humor mais comum</span>
              <span className="cartao-valor">{b.humorMaisFrequente}</span>
            </div>
          )}
        </div>
      )}
    </Ecra>
  )
}

function Numero({ cor, rotulo, valor, extra }: { cor: string; rotulo: string; valor: number; extra?: string }) {
  return (
    <div className={`cartao cor-${cor}`}>
      <span className="cartao-rotulo">{rotulo}</span>
      <span className="cartao-valor">{valor}</span>
      {extra && <span className="cartao-detalhe">{extra}</span>}
    </div>
  )
}
