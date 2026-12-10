import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { CartaoAvisos } from '../components/CartaoAvisos'
import { CartaoTema } from '../components/CartaoTema'
import { CodigoCasal } from '../components/CodigoCasal'
import type { Casal, Membro } from '../lib/casal'
import { Perfil } from './Perfil'

interface DefinicoesProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  /** Id da pessoa que está a usar este telemóvel. */
  eu: string | null
  guardarPerfil: (nome: string, avatar: string | null) => Promise<string | null>
  aoVoltar: () => void
}

export function Definicoes({ cliente, casal, membros, eu, guardarPerfil, aoVoltar }: DefinicoesProps) {
  const [aVerPerfil, setAVerPerfil] = useState(false)

  if (aVerPerfil) {
    return (
      <Perfil
        cliente={cliente}
        membros={membros}
        eu={eu}
        guardarPerfil={guardarPerfil}
        aoVoltar={() => setAVerPerfil(false)}
      />
    )
  }

  return (
    <section>
      <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
        ← Voltar
      </button>
      <h1 className="pagina-titulo">Definições</h1>
      <p className="pagina-subtitulo">O teu perfil, os avisos e o aspeto da app</p>

      <ul className="lista-dates">
        <li>
          <button type="button" className="date-cartao" onClick={() => setAVerPerfil(true)}>
            <span className="entrada-icone" aria-hidden="true">
              🪪
            </span>
            <span className="date-texto">
              <span className="date-titulo">Perfil e aparelhos</span>
              <span className="date-detalhe">O teu nome, o teu emoji e onde entraste</span>
            </span>
          </button>
        </li>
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
