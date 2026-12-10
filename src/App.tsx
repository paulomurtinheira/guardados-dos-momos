import { useState } from 'react'
import './App.css'
import { Pagina } from './components/Pagina'
import { TabBar, type SeparadorId } from './components/TabBar'

function App() {
  const [ativo, setAtivo] = useState<SeparadorId>('inicio')

  return (
    <div className="app">
      <main className="conteudo">
        {ativo === 'inicio' && (
          <Pagina
            titulo="Guardados dos Momos"
            subtitulo="O nosso cantinho"
            icone="🤍"
            mensagemVazia="Aqui vai viver o contador do nosso tempo juntos."
          />
        )}
        {ativo === 'memorias' && (
          <Pagina
            titulo="Memórias"
            subtitulo="Os nossos momentos"
            icone="📷"
            mensagemVazia="Ainda não há fotos. Em breve."
          />
        )}
        {ativo === 'notas' && (
          <Pagina
            titulo="Notas"
            subtitulo="Cartinhas e mensagens"
            icone="💌"
            mensagemVazia="Ainda não há notas. Em breve."
          />
        )}
        {ativo === 'listas' && (
          <Pagina
            titulo="Listas"
            subtitulo="Planos a dois"
            icone="✨"
            mensagemVazia="Ainda não há listas. Em breve."
          />
        )}
      </main>
      <TabBar ativo={ativo} aoEscolher={setAtivo} />
    </div>
  )
}

export default App
