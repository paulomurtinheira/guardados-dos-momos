import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CartaoCartas, CartaoContagens, CartaoHoje, CartaoNesteDia } from '../components/CartoesInicio'
import { CartaoRecado } from '../components/CartaoRecado'
import { Contador } from '../components/Contador'
import { Convite } from '../components/Convite'
import { FormularioMarcos } from '../components/FormularioMarcos'
import { useHoje } from '../hooks/useHoje'
import type { Casal, Marcos, Membro } from '../lib/casal'
import type { EcraMais } from '../lib/navegacao'

interface InicioProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  guardarDatas: (marcos: Marcos) => Promise<string | null>
  /** Abre um ecrã do menu "Mais". */
  aoAbrirMais: (ecra: EcraMais) => void
}

export function Inicio({ cliente, casal, membros, eu, guardarDatas, aoAbrirMais }: InicioProps) {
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
      <Contador
        marcos={casal.marcos}
        hoje={hoje}
        subtitulo={subtitulo}
        aoEditar={() => setAEditar(true)}
      />
      {membros.length < 2 && <Convite codigo={casal.codigoConvite} />}
      <CartaoCartas cliente={cliente} hoje={hoje} aoAbrir={aoAbrirMais} eu={eu} />
      <CartaoNesteDia cliente={cliente} hoje={hoje} />
      <CartaoContagens cliente={cliente} hoje={hoje} aoAbrir={aoAbrirMais} />
      <CartaoHoje cliente={cliente} hoje={hoje} aoAbrir={aoAbrirMais} membros={membros} eu={eu} />
      <CartaoRecado cliente={cliente} membros={membros} eu={eu} />
    </>
  )
}
