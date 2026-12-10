import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CartaoRecado } from '../components/CartaoRecado'
import { Contador } from '../components/Contador'
import { Convite } from '../components/Convite'
import { FormularioMarcos } from '../components/FormularioMarcos'
import { useHoje } from '../hooks/useHoje'
import type { Casal, Marcos, Membro } from '../lib/casal'

interface InicioProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  guardarDatas: (marcos: Marcos) => Promise<string | null>
}

export function Inicio({ cliente, casal, membros, eu, guardarDatas }: InicioProps) {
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
      <CartaoRecado cliente={cliente} membros={membros} eu={eu} />
    </>
  )
}
