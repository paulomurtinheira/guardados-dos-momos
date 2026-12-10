import type { SupabaseClient } from '@supabase/supabase-js'
import { BarraPaineis, usePainel, type InfoPainel } from '../components/Paineis'
import type { Membro } from '../lib/casal'
import { PAINEIS_NOS, type PainelNos } from '../lib/navegacao'
import { Cartas } from './Cartas'
import { Humor } from './Humor'
import { Pergunta } from './Pergunta'
import { Recados } from './Recados'

const PAINEIS: Array<InfoPainel<PainelNos>> = [
  { id: 'recados', icone: '💌', nome: 'Recados' },
  { id: 'pergunta', icone: '💭', nome: 'Pergunta do dia' },
  { id: 'humor', icone: '🙂', nome: 'Humor' },
  { id: 'cartas', icone: '✉️', nome: 'Cartas' },
]

interface NosProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  painelInicial?: PainelNos
}

/** Tudo o que é falar um com o outro. */
export function Nos({ cliente, membros, eu, painelInicial }: NosProps) {
  const [painel, escolher] = usePainel('nos', PAINEIS_NOS, painelInicial)

  return (
    <>
      <BarraPaineis paineis={PAINEIS} ativo={painel} aoEscolher={escolher} rotulo="Nós" />
      {painel === 'recados' && <Recados cliente={cliente} membros={membros} eu={eu} />}
      {painel === 'pergunta' && <Pergunta cliente={cliente} membros={membros} eu={eu} />}
      {painel === 'humor' && <Humor cliente={cliente} membros={membros} eu={eu} />}
      {painel === 'cartas' && <Cartas cliente={cliente} membros={membros} eu={eu} />}
    </>
  )
}
