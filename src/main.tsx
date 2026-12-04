import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { iniciarSyncAutomatico } from './sync'
import { aplicarTema, temaSalvo } from './tema'

aplicarTema(temaSalvo())
iniciarSyncAutomatico()

// Pede ao navegador para não apagar os dados guardados no aparelho.
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
