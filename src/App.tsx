import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import './App.css'
import { Casca } from './components/Casca'
import { Entrar } from './components/Entrar'
import { LigarCasal } from './components/LigarCasal'
import { Pagina } from './components/Pagina'
import { TabBar, type SeparadorId } from './components/TabBar'
import { useCasal, type AcoesCasal } from './hooks/useCasal'
import { useSessao } from './hooks/useSessao'
import type { Casal, Membro } from './lib/casal'
import { supabase } from './lib/supabase'
import { Inicio } from './pages/Inicio'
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
  const { aCarregar, sessao } = useSessao(cliente)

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
        <Entrar cliente={cliente} />
      </Casca>
    )
  }
  // key: ao trocar de conta, o estado do casal recomeça do zero
  return <ComSessao key={sessao.user.id} cliente={cliente} email={sessao.user.email ?? ''} />
}

function ComSessao({ cliente, email }: { cliente: SupabaseClient; email: string }) {
  const [estado, acoes] = useCasal(cliente)
  const sair = () => void cliente.auth.signOut()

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
        <button type="button" className="botao-texto" onClick={sair}>
          Sair da conta
        </button>
      </Casca>
    )
  }
  if (estado.tipo === 'sem-casal') {
    return (
      <Casca>
        <LigarCasal acoes={acoes} aoSair={sair} />
      </Casca>
    )
  }
  return (
    <Principal casal={estado.casal} membros={estado.membros} acoes={acoes} email={email} aoSair={sair} />
  )
}

interface PrincipalProps {
  casal: Casal
  membros: Membro[]
  acoes: AcoesCasal
  email: string
  aoSair: () => void
}

function Principal({ casal, membros, acoes, email, aoSair }: PrincipalProps) {
  const [ativo, setAtivo] = useState<SeparadorId>('inicio')

  return (
    <div className="app">
      <main className="conteudo">
        {ativo === 'inicio' && (
          <Inicio casal={casal} membros={membros} guardarDatas={acoes.guardarDatas} />
        )}
        {ativo === 'memorias' && (
          <Pagina
            titulo="Memórias"
            subtitulo="Um capítulo por mês"
            icone="📖"
            mensagemVazia="O livro dos nossos meses vai viver aqui. Em breve."
          />
        )}
        {ativo === 'dates' && (
          <Pagina
            titulo="Dates"
            subtitulo="Próximos, tier list e todos os que já fizemos"
            icone="🍽️"
            mensagemVazia="Ainda não há dates. Em breve."
          />
        )}
        {ativo === 'presentes' && (
          <Pagina
            titulo="Presentes"
            subtitulo="O que gostávamos de receber"
            icone="🎁"
            mensagemVazia="As listas de desejos de cada um. Em breve."
          />
        )}
        {ativo === 'mais' && <Mais email={email} membros={membros} aoSair={aoSair} />}
      </main>
      <TabBar ativo={ativo} aoEscolher={setAtivo} />
    </div>
  )
}

export default App
