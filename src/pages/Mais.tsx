import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CartaoAvisos } from '../components/CartaoAvisos'
import { CartaoTema } from '../components/CartaoTema'
import { CodigoCasal } from '../components/CodigoCasal'
import type { Casal, Membro } from '../lib/casal'
import type { EcraMais } from '../lib/navegacao'
import { Album } from './Album'
import { Balanco } from './Balanco'
import { Cartas } from './Cartas'
import { Cofre } from './Cofre'
import { Contagens } from './Contagens'
import { Desejos } from './Desejos'
import { Humor } from './Humor'
import { Listas } from './Listas'
import { Notas } from './Notas'
import { Perfil } from './Perfil'
import { Pergunta } from './Pergunta'
import { Recados } from './Recados'

interface MaisProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  guardarPerfil: (nome: string, avatar: string | null) => Promise<string | null>
  /** O ecrã com que abre (o Início pode levar direto a um deles). */
  ecraInicial?: EcraMais
}

const ENTRADAS: Array<[Exclude<EcraMais, 'menu'>, string, string, string]> = [
  ['recados', '💌', 'Recados', 'Mensagens curtas um para o outro'],
  ['pergunta', '💭', 'Pergunta do dia', 'Uma pergunta por dia, para os dois'],
  ['humor', '🙂', 'Humor', 'Como estamos hoje'],
  ['cartas', '✉️', 'Cartas', 'Cartas que só abrem numa data'],
  ['contagens', '⏳', 'Contagens', 'Quantos dias faltam para o que importa'],
  ['desejos', '🌠', 'Desejos', 'O que queremos viver a dois'],
  ['album', '📷', 'Álbum', 'Fotos soltas, com o sítio onde foram'],
  ['listas', '📝', 'Listas', 'Compras, filmes, sítios a visitar'],
  ['notas', '🗒️', 'Notas', 'Ideias, planos e coisas para lembrar'],
  ['cofre', '🔒', 'Cofre', 'Surpresas que só tu vês'],
  ['balanco', '🏆', 'O nosso ano', 'Um resumo do que viveram'],
  ['perfil', '🪪', 'Perfil e aparelhos', 'O teu nome, o teu emoji e onde entraste'],
]

export function Mais({ cliente, casal, membros, eu, guardarPerfil, ecraInicial = 'menu' }: MaisProps) {
  const [ecra, setEcra] = useState<EcraMais>(ecraInicial)
  const voltar = () => setEcra('menu')

  if (ecra === 'recados') return <Recados cliente={cliente} membros={membros} eu={eu} aoVoltar={voltar} />
  if (ecra === 'listas') return <Listas cliente={cliente} aoVoltar={voltar} />
  if (ecra === 'notas') return <Notas cliente={cliente} aoVoltar={voltar} />
  if (ecra === 'contagens') return <Contagens cliente={cliente} aoVoltar={voltar} />
  if (ecra === 'humor') return <Humor cliente={cliente} membros={membros} eu={eu} aoVoltar={voltar} />
  if (ecra === 'pergunta') return <Pergunta cliente={cliente} membros={membros} eu={eu} aoVoltar={voltar} />
  if (ecra === 'cartas') return <Cartas cliente={cliente} membros={membros} eu={eu} aoVoltar={voltar} />
  if (ecra === 'desejos') return <Desejos cliente={cliente} aoVoltar={voltar} />
  if (ecra === 'album') return <Album cliente={cliente} casalId={casal.id} aoVoltar={voltar} />
  if (ecra === 'cofre') return <Cofre cliente={cliente} eu={eu} aoVoltar={voltar} />
  if (ecra === 'balanco') return <Balanco cliente={cliente} casal={casal} eu={eu} aoVoltar={voltar} />
  if (ecra === 'perfil') {
    return <Perfil cliente={cliente} membros={membros} eu={eu} guardarPerfil={guardarPerfil} aoVoltar={voltar} />
  }

  return (
    <section>
      <h1 className="pagina-titulo">Mais</h1>
      <p className="pagina-subtitulo">O dia a dia a dois</p>

      <ul className="lista-dates">
        {ENTRADAS.map(([id, icone, titulo, detalhe]) => (
          <li key={id}>
            <button type="button" className="date-cartao" onClick={() => setEcra(id)}>
              <span className="entrada-icone" aria-hidden="true">
                {icone}
              </span>
              <span className="date-texto">
                <span className="date-titulo">{titulo}</span>
                <span className="date-detalhe">{detalhe}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <CartaoAvisos cliente={cliente} />

      <CartaoTema />

      <div className="cartao conta">
        <span className="cartao-rotulo">O vosso casal</span>
        <span className="cartao-valor">
          {membros
            .map((m) => `${m.avatar ? `${m.avatar} ` : ''}${m.nome}${m.id === eu ? ' (tu)' : ''}`)
            .join(' & ')}
        </span>
      </div>

      <div className="cartao convite">
        <span className="cartao-rotulo">🔑 Código do casal</span>
        <span className="cartao-detalhe">
          Guarda-o nas tuas notas. Se desinstalares a app, entras outra vez com este código e o teu
          nome, e está tudo lá.
        </span>
        <CodigoCasal codigo={casal.codigoConvite} />
      </div>
    </section>
  )
}
