import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import {
  aEsperar,
  cartaDaLinha,
  colunasCarta,
  enviadasAbertas,
  MAX_CARTA,
  porLer,
  recebidas,
  validarCarta,
  type Carta,
  type LinhaCarta,
} from '../lib/cartas'
import { diasEntre, lerIso } from '../lib/datas'
import type { Membro } from '../lib/casal'
import { formatarData } from '../lib/texto'

interface CartasProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  aoVoltar?: () => void
}

type Separador = 'recebidas' | 'escrever' | 'minhas'

export function Cartas({ cliente, membros, eu, aoVoltar }: CartasProps) {
  const [estado, acoes] = useTabela<LinhaCarta, Carta>(cliente, 'cartas', 'id, de_id, titulo, texto, abre_em, lida_em, criado_em', cartaDaLinha)
  const hoje = useHoje()
  const [separador, setSeparador] = useState<Separador>('recebidas')
  const [aberta, setAberta] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const cartas = estado.tipo === 'pronto' ? estado.itens : []
  const outro = membros.find((m) => m.id !== eu)

  async function abrir(c: Carta) {
    setAberta(aberta === c.id ? null : c.id)
    // Quem recebe marca como lida ao abrir
    if (c.deId !== eu && !c.lidaEm) await acoes.atualizar(c.id, { lida_em: new Date().toISOString() })
  }

  const porLerIds = new Set(porLer(cartas, eu, hoje).map((c) => c.id))

  return (
    <Ecra titulo="Cartas" subtitulo="Cartas para o futuro: só abrem no dia escolhido" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <div className="alternar" role="group" aria-label="Cartas">
        {(
          [
            ['recebidas', `Recebidas${porLerIds.size > 0 ? ` (${porLerIds.size})` : ''}`],
            ['escrever', 'Escrever'],
            ['minhas', 'As minhas'],
          ] as const
        ).map(([id, nome]) => (
          <button key={id} type="button" aria-pressed={separador === id} onClick={() => setSeparador(id)}>
            {nome}
          </button>
        ))}
      </div>
      <Erro texto={erro} />

      {separador === 'recebidas' &&
        (recebidas(cartas, eu, hoje).length === 0 ? (
          <Vazio icone="💌" texto={outro ? `Ainda não há cartas de ${outro.nome} abertas.` : 'Ainda não há cartas abertas.'} />
        ) : (
          <ul className="lista-dates">
            {recebidas(cartas, eu, hoje).map((c) => (
              <CartaItem key={c.id} carta={c} nova={porLerIds.has(c.id)} aberta={aberta === c.id} aoAbrir={() => void abrir(c)} />
            ))}
          </ul>
        ))}

      {separador === 'escrever' && (
        <NovaCarta
          para={outro?.nome ?? null}
          hoje={hoje}
          aoEnviar={async (dados) => {
            const falha = await acoes.inserir(colunasCarta(dados))
            if (!falha) setSeparador('minhas')
            return falha
          }}
        />
      )}

      {separador === 'minhas' && (
        <>
          {aEsperar(cartas, eu, hoje).length === 0 && enviadasAbertas(cartas, eu, hoje).length === 0 && (
            <Vazio icone="✉️" texto="Ainda não escreveste nenhuma carta." />
          )}
          {aEsperar(cartas, eu, hoje).length > 0 && <h2 className="capitulo-titulo">À espera do dia</h2>}
          <ul className="lista-dates">
            {aEsperar(cartas, eu, hoje).map((c) => (
              <li key={c.id} className="cartao">
                <span className="date-titulo">🔒 {c.titulo}</span>
                <span className="date-detalhe">
                  Abre a {formatarData(c.abreEm)} · faltam {diasEntre(hoje, c.abreEm)} dias
                </span>
                <div className="presente-acoes">
                  <button type="button" className="chip" onClick={async () => setErro(await acoes.apagar(c.id))}>
                    Apagar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {enviadasAbertas(cartas, eu, hoje).length > 0 && <h2 className="capitulo-titulo">Já abriram</h2>}
          <ul className="lista-dates">
            {enviadasAbertas(cartas, eu, hoje).map((c) => (
              <CartaItem key={c.id} carta={c} nova={false} aberta={aberta === c.id} aoAbrir={() => void abrir(c)} />
            ))}
          </ul>
        </>
      )}
    </Ecra>
  )
}

function CartaItem({ carta, nova, aberta, aoAbrir }: { carta: Carta; nova: boolean; aberta: boolean; aoAbrir: () => void }) {
  return (
    <li className={`cartao carta${nova ? ' recado-novo' : ''}`}>
      <button type="button" className="botao-texto carta-cabecalho" aria-expanded={aberta} onClick={aoAbrir}>
        <span className="date-titulo">
          {nova ? '💌 ' : '✉️ '}
          {carta.titulo}
        </span>
        <span className="date-detalhe">Abriu a {formatarData(carta.abreEm)}</span>
      </button>
      {aberta && <p className="carta-texto">{carta.texto}</p>}
    </li>
  )
}

function NovaCarta({
  para,
  hoje,
  aoEnviar,
}: {
  para: string | null
  hoje: Parameters<typeof validarCarta>[1]
  aoEnviar: (dados: { titulo: string; texto: string; abreEm: ReturnType<typeof lerIso> }) => Promise<string | null>
}) {
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [dia, setDia] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const dados = { titulo, texto, abreEm: lerIso(dia) }
    const problema = validarCarta(dados, hoje)
    if (problema) return setErro(problema)
    const falha = await aoEnviar(dados)
    if (falha) return setErro(falha)
    setTitulo('')
    setTexto('')
    setDia('')
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <label className="campo">
        <span>Título</span>
        <input type="text" value={titulo} maxLength={80} placeholder="Para quando fizermos 5 anos" onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="campo">
        <span>A carta</span>
        <textarea rows={6} maxLength={MAX_CARTA} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <label className="campo">
        <span>Abre no dia</span>
        <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
      </label>
      <p className="aviso">
        {para ? `${para} só vê a carta a partir desse dia.` : 'O teu par só vê a carta a partir desse dia.'} Tu podes ler e apagar a tua
        sempre que quiseres.
      </p>
      <Erro texto={erro} />
      <button type="submit" className="botao">
        Guardar carta 💌
      </button>
    </form>
  )
}
