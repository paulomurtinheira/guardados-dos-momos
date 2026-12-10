import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import {
  colunasContagem,
  contagemDaLinha,
  descreverFalta,
  diasAte,
  passadas,
  porVir,
  validarContagem,
  type Contagem,
  type LinhaContagem,
} from '../lib/contagens'
import { lerIso } from '../lib/datas'
import { formatarData } from '../lib/texto'

const EMOJIS = ['✈️', '🎫', '🏖️', '🎂', '🏠', '💍', '🎄', '💗']

export function Contagens({ cliente, aoVoltar }: { cliente: SupabaseClient; aoVoltar?: () => void }) {
  const [estado, acoes] = useTabela<LinhaContagem, Contagem>(cliente, 'contagens', 'id, titulo, dia, emoji', contagemDaLinha)
  const hoje = useHoje()
  const [titulo, setTitulo] = useState('')
  const [dia, setDia] = useState('')
  const [emoji, setEmoji] = useState('✈️')
  const [erro, setErro] = useState<string | null>(null)

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const dados = { titulo, dia: lerIso(dia), emoji }
    const problema = validarContagem(dados, hoje)
    if (problema) return setErro(problema)
    const falha = await acoes.inserir(colunasContagem(dados))
    if (falha) return setErro(falha)
    setTitulo('')
    setDia('')
  }

  const itens = estado.tipo === 'pronto' ? estado.itens : []

  return (
    <Ecra titulo="Contagens" subtitulo="Quantos dias faltam para o que importa" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <form className="formulario" onSubmit={criar}>
        <label className="campo">
          <span>O que estamos à espera?</span>
          <input type="text" value={titulo} maxLength={60} placeholder="Viagem a Paris" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label className="campo">
          <span>Que dia?</span>
          <input type="date" value={dia} min={`${hoje.ano}-${String(hoje.mes).padStart(2, '0')}-${String(hoje.dia).padStart(2, '0')}`} onChange={(e) => setDia(e.target.value)} />
        </label>
        <div className="avatares" role="radiogroup" aria-label="Emoji">
          {EMOJIS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={emoji === x} className="avatar-opcao" onClick={() => setEmoji(x)}>
              {x}
            </button>
          ))}
        </div>
        <Erro texto={erro} />
        <button type="submit" className="botao">
          + Nova contagem
        </button>
      </form>

      {itens.length === 0 ? (
        <Vazio icone="⏳" texto="Ainda não há contagens. Criem a primeira." />
      ) : (
        <>
          <ul className="lista-dates">
            {porVir(itens, hoje).map((c) => (
              <LinhaDaContagem key={c.id} c={c} hoje={hoje} aoApagar={async () => setErro(await acoes.apagar(c.id))} />
            ))}
          </ul>
          {passadas(itens, hoje).length > 0 && (
            <>
              <h2 className="capitulo-titulo">Já passaram</h2>
              <ul className="lista-dates">
                {passadas(itens, hoje).map((c) => (
                  <LinhaDaContagem key={c.id} c={c} hoje={hoje} aoApagar={async () => setErro(await acoes.apagar(c.id))} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Ecra>
  )
}

function LinhaDaContagem({ c, hoje, aoApagar }: { c: Contagem; hoje: Parameters<typeof diasAte>[1]; aoApagar: () => void }) {
  return (
    <li className="cartao contagem">
      <span className="entrada-icone" aria-hidden="true">
        {c.emoji ?? '⏳'}
      </span>
      <span className="date-texto">
        <span className="date-titulo">{c.titulo}</span>
        <span className="date-detalhe">
          {descreverFalta(diasAte(c, hoje))} · {formatarData(c.dia)}
        </span>
      </span>
      <button type="button" className="chip" aria-label={`Apagar ${c.titulo}`} onClick={aoApagar}>
        Apagar
      </button>
    </li>
  )
}
