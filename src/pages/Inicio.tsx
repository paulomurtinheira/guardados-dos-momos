import { useState } from 'react'
import { Contador } from '../components/Contador'
import { Convite } from '../components/Convite'
import { FormularioMarcos } from '../components/FormularioMarcos'
import { useHoje } from '../hooks/useHoje'
import type { Casal, Marcos, Membro } from '../lib/casal'

interface InicioProps {
  casal: Casal
  membros: Membro[]
  guardarDatas: (marcos: Marcos) => Promise<string | null>
}

export function Inicio({ casal, membros, guardarDatas }: InicioProps) {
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
    </>
  )
}
