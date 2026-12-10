import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import './App.css'
import { Casca } from './components/Casca'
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
  return <Principal casal={estado.casal} membros={estado.membros} eu={estado.eu} acoes={acoes} />
}

interface PrincipalProps {
  casal: Casal
  membros: Membro[]
  eu: string | null
  acoes: AcoesCasal
}

function Principal({ casal, membros, eu, acoes }: PrincipalProps) {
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
        {ativo === 'mais' && <Mais casal={casal} membros={membros} eu={eu} />}
      </main>
      <TabBar ativo={ativo} aoEscolher={setAtivo} />
    </div>
  )
}

export default App
