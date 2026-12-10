import type { SupabaseClient } from '@supabase/supabase-js'
import { BarraPaineis, usePainel, type InfoPainel } from '../components/Paineis'
import type { Membro } from '../lib/casal'
import { PAINEIS_ORGANIZAR, type PainelOrganizar } from '../lib/navegacao'
import { Contagens } from './Contagens'
import { Cofre } from './Cofre'
import { Desejos } from './Desejos'
import { Listas } from './Listas'
import { Notas } from './Notas'
import { Presentes } from './Presentes'

const PAINEIS: Array<InfoPainel<PainelOrganizar>> = [
  { id: 'presentes', icone: '🎁', nome: 'Presentes' },
  { id: 'listas', icone: '📝', nome: 'Listas' },
  { id: 'notas', icone: '🗒️', nome: 'Notas' },
  { id: 'desejos', icone: '🌠', nome: 'Desejos' },
  { id: 'contagens', icone: '⏳', nome: 'Contagens' },
  { id: 'cofre', icone: '🔒', nome: 'Cofre' },
]

interface OrganizarProps {
  cliente: SupabaseClient
  membros: Membro[]
  eu: string | null
  painelInicial?: PainelOrganizar
}

/** Tudo o que é planear e guardar para os dois. */
export function Organizar({ cliente, membros, eu, painelInicial }: OrganizarProps) {
  const [painel, escolher] = usePainel('organizar', PAINEIS_ORGANIZAR, painelInicial)

  return (
    <>
      <BarraPaineis paineis={PAINEIS} ativo={painel} aoEscolher={escolher} rotulo="Organizar" />
      {painel === 'presentes' && <Presentes cliente={cliente} membros={membros} eu={eu} />}
      {painel === 'listas' && <Listas cliente={cliente} />}
      {painel === 'notas' && <Notas cliente={cliente} />}
      {painel === 'desejos' && <Desejos cliente={cliente} />}
      {painel === 'contagens' && <Contagens cliente={cliente} />}
      {painel === 'cofre' && <Cofre cliente={cliente} eu={eu} />}
    </>
  )
}
