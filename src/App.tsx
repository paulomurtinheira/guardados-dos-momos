import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import './App.css'
import { Casca } from './components/Casca'
import { LigarCasal } from './components/LigarCasal'
import { TabBar, type SeparadorId } from './components/TabBar'
import { useCasal, type AcoesCasal } from './hooks/useCasal'
import { useOnline } from './hooks/useOnline'
import { useSessao } from './hooks/useSessao'
import type { Casal, Membro } from './lib/casal'
import { supabase } from './lib/supabase'
import { Dates } from './pages/Dates'
import { Inicio } from './pages/Inicio'
import { Memorias } from './pages/Memorias'
import { Presentes } from './pages/Presentes'
import type { EcraMais } from './lib/navegacao'
import { Mais } from './pages/Mais'

function App() {
  if (!supabase) {
    return (
      <Casca>
        <p className="mensagem-ecra">
          A app ainda não está ligada à base de dados. Faltam as variáveis VITE_SUPABASE_URL e
          VITE_SUPABASE_PUBLISHABLE_KEY.
        </p>
      </Casca>
    )
  }
  return <ComSupabase cliente={supabase} />
}

function ComSupabase({ cliente }: { cliente: SupabaseClient }) {
  const [{ aCarregar, sessao, erro }, tentarOutraVez] = useSessao(cliente)

  if (aCarregar) {
    return (
      <Casca>
        <p className="mensagem-ecra">🤍 A carregar…</p>
      </Casca>
    )
  }
  if (!sessao) {
    return (
      <Casca>
        <p className="mensagem-ecra">{erro ?? 'Algo correu mal. Tenta outra vez.'}</p>
        <button type="button" className="botao" onClick={tentarOutraVez}>
          Tentar outra vez
        </button>
      </Casca>
    )
  }
  // key: se a sessão mudar (ex.: dados do site apagados), o estado do casal recomeça do zero
  return <ComSessao key={sessao.user.id} cliente={cliente} />
}

function ComSessao({ cliente }: { cliente: SupabaseClient }) {
  const [estado, acoes] = useCasal(cliente)

  if (estado.tipo === 'a-carregar') {
    return (
      <Casca>
        <p className="mensagem-ecra">🤍 A carregar…</p>
      </Casca>
    )
  }
  if (estado.tipo === 'erro') {
    return (
      <Casca>
        <p className="mensagem-ecra">{estado.mensagem}</p>
        <button type="button" className="botao" onClick={() => void acoes.recarregar()}>
          Tentar outra vez
        </button>
      </Casca>
    )
  }
  if (estado.tipo === 'sem-casal') {
    return (
      <Casca>
        <LigarCasal acoes={acoes} />
      </Casca>
    )
  }
  return (
    <Principal
      cliente={cliente}
      casal={estado.casal}
      membros={estado.membros}
      eu={estado.eu}
      acoes={acoes}
    />
  )
}

interface PrincipalProps {
  cliente: SupabaseClient
  casal: Casal
  membros: Membro[]
  eu: string | null
  acoes: AcoesCasal
}

function Principal({ cliente, casal, membros, eu, acoes }: PrincipalProps) {
  const [ativo, setAtivo] = useState<SeparadorId>('inicio')
  // O ecrã de "Mais" para onde o Início quer ir; tocar no separador volta ao menu
  const [maisEcra, setMaisEcra] = useState<EcraMais>('menu')
  const online = useOnline()

  return (
    <div className="app">
      <main className="conteudo">
        {!online && (
          <p className="aviso-offline" role="status">
            Sem internet. Estás a ver o que ficou guardado da última vez; para guardar coisas novas
            precisas de ligação.
          </p>
        )}
        {ativo === 'inicio' && (
          <Inicio
            cliente={cliente}
            casal={casal}
            membros={membros}
            eu={eu}
            guardarDatas={acoes.guardarDatas}
            aoAbrirMais={(ecra) => {
              setMaisEcra(ecra)
              setAtivo('mais')
            }}
          />
        )}
        {ativo === 'memorias' && <Memorias cliente={cliente} casalId={casal.id} />}
        {ativo === 'dates' && <Dates cliente={cliente} casalId={casal.id} membros={membros} eu={eu} />}
        {ativo === 'presentes' && <Presentes cliente={cliente} membros={membros} eu={eu} />}
        {ativo === 'mais' && <Mais
            key={maisEcra}
            cliente={cliente}
            casal={casal}
            membros={membros}
            eu={eu}
            guardarPerfil={acoes.guardarPerfil}
            ecraInicial={maisEcra}
          />}
      </main>
      <TabBar
        ativo={ativo}
        aoEscolher={(id) => {
          setMaisEcra('menu')
          setAtivo(id)
        }}
      />
    </div>
  )
}

export default App
