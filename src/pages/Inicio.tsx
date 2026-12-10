import { useState } from 'react'
import { Contador } from '../components/Contador'
import { FormularioMarcos } from '../components/FormularioMarcos'
import { useHoje } from '../hooks/useHoje'
import { carregarMarcos, guardarMarcos, type Marcos } from '../lib/armazenamento'

export function Inicio() {
  const [marcos, setMarcos] = useState<Marcos | null>(carregarMarcos)
  const [aEditar, setAEditar] = useState(false)
  const hoje = useHoje()

  function guardar(novos: Marcos) {
    guardarMarcos(novos)
    setMarcos(novos)
    setAEditar(false)
  }

  if (!marcos || aEditar) {
    return (
      <FormularioMarcos
        inicial={marcos}
        hoje={hoje}
        aoGuardar={guardar}
        aoCancelar={marcos ? () => setAEditar(false) : undefined}
      />
    )
  }

  return <Contador marcos={marcos} hoje={hoje} aoEditar={() => setAEditar(true)} />
}
