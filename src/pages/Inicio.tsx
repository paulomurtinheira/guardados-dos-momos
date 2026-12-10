import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CartaoCartas, CartaoContagens, CartaoHoje, CartaoNesteDia } from '../components/CartoesInicio'
import { CartaoRecado } from '../components/CartaoRecado'
import { Contador } from '../components/Contador'
import { Convite } from '../components/Convite'
import { FormularioMarcos } from '../components/FormularioMarcos'
import { useHoje } from '../hooks/useHoje'
import type { Casal, Marcos, Membro } from '../lib/casal'
import type { Destino } from '../lib/navegacao'

interface InicioProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  guardarDatas: (marcos: Marcos) => Promise<string | null>
  /** Leva a um painel de outro separador. */
  aoAbrir: (destino: Destino) => void
  aoAbrirDefinicoes: () => void
}

export function Inicio({ cliente, casal, membros, eu, guardarDatas, aoAbrir, aoAbrirDefinicoes }: InicioProps) {
  const [aEditar, setAEditar] = useState(false)
  const hoje = useHoje()

  async function guardar(novos: Marcos) {
    const falha = await guardarDatas(novos)
    if (!falha) setAEditar(false)
    return falha
  }

  if (!casal.marcos || aEditar) {
    return (
      <FormularioMarcos
        inicial={casal.marcos}
        hoje={hoje}
        aoGuardar={guardar}
        aoCancelar={casal.marcos ? () => setAEditar(false) : undefined}
      />
    )
  }

  const subtitulo =
    membros.length === 2 ? membros.map((m) => m.nome).join(' & ') : 'O nosso cantinho'

  return (
    <>
      <div className="inicio-topo">
        <button type="button" className="botao-texto" onClick={aoAbrirDefinicoes}>
          ⚙️ Definições
        </button>
      </div>
      <Contador
        marcos={casal.marcos}
        hoje={hoje}
        subtitulo={subtitulo}
        aoEditar={() => setAEditar(true)}
      />
      {membros.length < 2 && <Convite codigo={casal.codigoConvite} />}
      <CartaoCartas cliente={cliente} hoje={hoje} aoAbrir={aoAbrir} eu={eu} />
      <CartaoNesteDia cliente={cliente} hoje={hoje} />
      <CartaoContagens cliente={cliente} hoje={hoje} aoAbrir={aoAbrir} />
      <CartaoHoje cliente={cliente} hoje={hoje} aoAbrir={aoAbrir} membros={membros} eu={eu} />
      <CartaoRecado cliente={cliente} membros={membros} eu={eu} />
    </>
  )
}
