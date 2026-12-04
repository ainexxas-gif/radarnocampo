import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { iniciarSyncAutomatico } from './sync'
import { aplicarTema, temaSalvo } from './tema'
import { supabase } from './supabase'
import { registerSW } from 'virtual:pwa-register'
import { avisarNovaVersao } from './atualizacao'

// Versão nova publicada: aparece o aviso "Nova versão disponível · Atualizar".
// Não recarrega sozinho para não interromper quem está preenchendo um relatório.
if (location.protocol.startsWith('http')) {
  const atualizar = registerSW({
    immediate: true,
    onNeedRefresh() {
      avisarNovaVersao(() => atualizar(true))
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const checar = () => navigator.onLine && reg.update().catch(() => {})
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checar())
      setInterval(checar, 30 * 60_000)
    },
  })
  void atualizar
}

aplicarTema(temaSalvo())

/**
 * Links que chegam por e-mail (convite, esqueci a senha) trazem a sessão no endereço
 * (#access_token=...&type=invite). O Supabase lê isso ao iniciar; depois mandamos a
 * pessoa para a tela certa do app.
 */
async function tratarLinkDoEmail() {
  const h = window.location.hash
  if (/access_token=|error_code=/.test(h)) {
    const p = new URLSearchParams(h.slice(1))
    const tipo = p.get('type')
    if (p.get('error_code')) {
      history.replaceState(null, '', window.location.pathname + '#/config?link=expirado')
      return
    }
    await supabase()?.auth.getSession()
    const destino = tipo === 'invite' || tipo === 'recovery' ? '#/definir-senha' : '#/'
    history.replaceState(null, '', window.location.pathname + destino)
  }
}


// Pede ao navegador para não apagar os dados guardados no aparelho.
navigator.storage?.persist?.().catch(() => {})

tratarLinkDoEmail()
  .catch(() => {})
  .finally(() => {
    iniciarSyncAutomatico()
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
