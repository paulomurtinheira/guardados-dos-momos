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
import type { Destino } from './lib/navegacao'
import { Definicoes } from './pages/Definicoes'
import { Nos } from './pages/Nos'
import { Organizar } from './pages/Organizar'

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
  // O painel para onde o Início quer ir (some quando se toca num separador)
  const [destino, setDestino] = useState<Destino | null>(null)
  const [aVerDefinicoes, setAVerDefinicoes] = useState(false)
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
        {aVerDefinicoes ? (
          <Definicoes
            cliente={cliente}
            casal={casal}
            membros={membros}
            eu={eu}
            guardarPerfil={acoes.guardarPerfil}
            aoVoltar={() => setAVerDefinicoes(false)}
          />
        ) : (
          <>
            {ativo === 'inicio' && (
              <Inicio
                cliente={cliente}
                casal={casal}
                membros={membros}
                eu={eu}
                guardarDatas={acoes.guardarDatas}
                aoAbrir={(d) => {
                  setDestino(d)
                  setAtivo(d.separador)
                }}
                aoAbrirDefinicoes={() => setAVerDefinicoes(true)}
              />
            )}
            {ativo === 'memorias' && (
              <Memorias
                cliente={cliente}
                casal={casal}
                eu={eu}
                painelInicial={destino?.separador === 'memorias' ? destino.painel : undefined}
              />
            )}
            {ativo === 'dates' && <Dates cliente={cliente} casalId={casal.id} membros={membros} eu={eu} />}
            {ativo === 'nos' && (
              <Nos
                cliente={cliente}
                membros={membros}
                eu={eu}
                painelInicial={destino?.separador === 'nos' ? destino.painel : undefined}
              />
            )}
            {ativo === 'organizar' && (
              <Organizar
                cliente={cliente}
                membros={membros}
                eu={eu}
                painelInicial={destino?.separador === 'organizar' ? destino.painel : undefined}
              />
            )}
          </>
        )}
      </main>
      <TabBar
        ativo={ativo}
        aoEscolher={(id) => {
          setDestino(null)
          setAVerDefinicoes(false)
          setAtivo(id)
        }}
      />
    </div>
  )
}

export default App
