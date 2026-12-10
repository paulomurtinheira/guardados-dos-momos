import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { iniciarTema } from './lib/tema'

iniciarTema()

// Pede ao telemóvel para não apagar os dados da app (sessão, código do casal) quando precisa de espaço
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
