import { useState } from 'react'
import './App.css'
import { Pagina } from './components/Pagina'
import { TabBar, type SeparadorId } from './components/TabBar'
import { Inicio } from './pages/Inicio'

function App() {
  const [ativo, setAtivo] = useState<SeparadorId>('inicio')

  return (
    <div className="app">
      <main className="conteudo">
        {ativo === 'inicio' && <Inicio />}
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
        {ativo === 'mais' && (
          <Pagina
            titulo="Mais"
            subtitulo="Notas, listas e o que vier a seguir"
            icone="✨"
            mensagemVazia="Notas e listas partilhadas. Em breve."
          />
        )}
      </main>
      <TabBar ativo={ativo} aoEscolher={setAtivo} />
    </div>
  )
}

export default App
