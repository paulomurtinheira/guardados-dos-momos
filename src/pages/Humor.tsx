import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import type { Membro } from '../lib/casal'
import { paraIso } from '../lib/datas'
import { mensagemDeErro } from '../lib/erros'
import { historico, humorDaLinha, humorDoDia, HUMORES, MAX_NOTA_HUMOR, type Humor as HumorTipo, type LinhaHumor } from '../lib/humor'
import { formatarData } from '../lib/texto'

interface HumorProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  aoVoltar?: () => void
}

export function Humor({ cliente, membros, eu, aoVoltar }: HumorProps) {
  const [estado, acoes] = useTabela<LinhaHumor, HumorTipo>(cliente, 'humores', 'id, membro_id, dia, emoji, nota', humorDaLinha)
  const hoje = useHoje()
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const humores = estado.tipo === 'pronto' ? estado.itens : []
  const meu = humorDoDia(humores, eu, hoje)
  const nome = (id: string) => (id === eu ? 'Tu' : (membros.find((m) => m.id === id)?.nome ?? 'Alguém'))

  async function escolher(emoji: string) {
    setErro(null)
    const { error } = await cliente.rpc('definir_humor', { p_dia: paraIso(hoje), p_emoji: emoji, p_nota: nota })
    if (error) return setErro(mensagemDeErro(error))
    await acoes.recarregar()
  }

  return (
    <Ecra titulo="Humor" subtitulo="Como estamos hoje, um para o outro" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <div className="cartao cor-amarelo">
        <span className="cartao-rotulo">Como estás hoje?</span>
        <div className="avatares" role="radiogroup" aria-label="O teu humor">
          {HUMORES.map((h) => (
            <button key={h.emoji} type="button" role="radio" aria-checked={meu?.emoji === h.emoji} aria-label={h.nome} title={h.nome} className="avatar-opcao" onClick={() => void escolher(h.emoji)}>
              {h.emoji}
            </button>
          ))}
        </div>
        <label className="campo">
          <span>Uma nota (opcional, vai com o próximo emoji que escolheres)</span>
          <input type="text" value={nota} maxLength={MAX_NOTA_HUMOR} placeholder="Dia cheio, mas com saudades tuas" onChange={(e) => setNota(e.target.value)} />
        </label>
        <Erro texto={erro} />
      </div>

      <h2 className="capitulo-titulo">Últimos dias</h2>
      {humores.length === 0 ? (
        <Vazio icone="🙂" texto="Ainda ninguém disse como está. Escolhe o primeiro emoji." />
      ) : (
        <ul className="lista-dates">
          {historico(humores).map((d) => (
            <li key={d.chave} className="cartao">
              <span className="date-detalhe">{formatarData(d.dia)}</span>
              {d.humores.map((h) => (
                <span key={h.id} className="date-titulo">
                  {h.emoji} {nome(h.membroId)}
                  {h.nota ? <span className="date-detalhe"> · {h.nota}</span> : null}
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Ecra>
  )
}
