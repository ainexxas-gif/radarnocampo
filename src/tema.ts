const CHAVE = 'radarnocampo.tema'
export type Tema = 'light' | 'dark'

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function aplicarTema(t: Tema) {
  document.documentElement.setAttribute('data-theme', t)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#07110E' : '#0F3B30')
  window.dispatchEvent(new Event('tema'))
  try {
    localStorage.setItem(CHAVE, t)
  } catch {
    /* sem armazenamento: só nesta sessão */
  }
}
