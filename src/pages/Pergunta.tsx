import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Ecra, Erro } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import type { Membro } from '../lib/casal'
import { compararDias, paraIso } from '../lib/datas'
import { MAX_RESPOSTA, perguntaDoDia, respostaDaLinha, validarResposta, type LinhaResposta, type Resposta } from '../lib/perguntas'
import { formatarData } from '../lib/texto'

interface PerguntaProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  aoVoltar?: () => void
}

export function Pergunta({ cliente, membros, eu, aoVoltar }: PerguntaProps) {
  const [estado, acoes] = useTabela<LinhaResposta, Resposta>(cliente, 'respostas', 'id, membro_id, dia, pergunta, texto', respostaDaLinha)
  const hoje = useHoje()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const respostas = estado.tipo === 'pronto' ? estado.itens : []
  const outro = membros.find((m) => m.id !== eu)
  const deHoje = respostas.filter((r) => compararDias(r.dia, hoje) === 0)
  const minha = deHoje.find((r) => r.membroId === eu)
  const dela = deHoje.find((r) => r.membroId !== eu)

  async function responder(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const problema = validarResposta(texto)
    if (problema) return setErro(problema)
    const falha = await acoes.inserir({ dia: paraIso(hoje), pergunta: perguntaDoDia(hoje), texto: texto.trim() })
    if (falha) return setErro(falha)
    setTexto('')
  }

  // Dias anteriores com respostas, do mais recente
  const antigos = [...new Set(respostas.filter((r) => compararDias(r.dia, hoje) < 0).map((r) => paraIso(r.dia)))].sort().reverse()

  return (
    <Ecra titulo="Pergunta do dia" subtitulo="Uma pergunta por dia, para os dois" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <div className="cartao cor-lilas">
        <span className="cartao-rotulo">Hoje</span>
        <span className="cartao-valor">{perguntaDoDia(hoje)}</span>
      </div>

      {minha ? (
        <div className="cartao">
          <span className="cartao-rotulo">A tua resposta</span>
          <p className="recado-texto">{minha.texto}</p>
        </div>
      ) : (
        <form className="formulario" onSubmit={responder}>
          <label className="campo">
            <span>A tua resposta</span>
            <textarea rows={3} maxLength={MAX_RESPOSTA} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          <Erro texto={erro} />
          <p className="aviso">{outro ? `A resposta de ${outro.nome} só aparece depois de responderes.` : 'A resposta do teu par só aparece depois de responderes.'}</p>
          <button type="submit" className="botao" disabled={texto.trim() === ''}>
            Responder
          </button>
        </form>
      )}

      {minha && (
        dela ? (
          <div className="cartao cor-menta">
            <span className="cartao-rotulo">{outro?.nome ?? 'O teu par'}</span>
            <p className="recado-texto">{dela.texto}</p>
          </div>
        ) : (
          <p className="aviso">{outro ? `${outro.nome} ainda não respondeu.` : 'O teu par ainda não respondeu.'}</p>
        )
      )}

      {antigos.length > 0 && <h2 className="capitulo-titulo">Dias anteriores</h2>}
      <ul className="lista-dates">
        {antigos.slice(0, 30).map((chave) => {
          const doDia = respostas.filter((r) => paraIso(r.dia) === chave)
          return (
            <li key={chave} className="cartao">
              <span className="date-detalhe">{formatarData(doDia[0].dia)}</span>
              <span className="date-titulo">{doDia[0].pergunta}</span>
              {doDia.map((r) => (
                <p key={r.id} className="recado-texto">
                  <strong>{r.membroId === eu ? 'Tu' : (membros.find((m) => m.id === r.membroId)?.nome ?? 'Alguém')}:</strong> {r.texto}
                </p>
              ))}
            </li>
          )
        })}
      </ul>
    </Ecra>
  )
}
