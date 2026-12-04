import { useEffect, useState } from 'react'

/**
 * Modo offline: o técnico liga quando a internet do lugar está oscilando.
 * Com ele ligado o app não usa a internet (não sincroniza, não busca clima);
 * tudo fica salvo no aparelho e é enviado quando ele desligar o modo.
 */
const CHAVE = 'radarnocampo.offline'

export function modoOffline() {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

export function definirModoOffline(on: boolean) {
  try {
    localStorage.setItem(CHAVE, on ? '1' : '0')
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new Event('modo-offline'))
}

/** Pode usar a internet agora? (tem sinal e o modo offline está desligado) */
export const podeUsarRede = () => navigator.onLine && !modoOffline()

export function useModoOffline() {
  const [on, setOn] = useState(modoOffline())
  useEffect(() => {
    const f = () => setOn(modoOffline())
    window.addEventListener('modo-offline', f)
    return () => window.removeEventListener('modo-offline', f)
  }, [])
  return on
}
