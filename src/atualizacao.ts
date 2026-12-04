import { useEffect, useState } from 'react'

/** Nova versão publicada (aviso "Atualizar") e convite para instalar o app. */
type Estado = { novaVersao: boolean; podeInstalar: boolean }
let estado: Estado = { novaVersao: false, podeInstalar: false }
let aplicar: (() => void) | null = null
let pedidoInstalar: { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } | null = null
const ouvintes = new Set<(e: Estado) => void>()
const mudar = (p: Partial<Estado>) => {
  estado = { ...estado, ...p }
  ouvintes.forEach((f) => f(estado))
}

export function avisarNovaVersao(fn: () => void) {
  aplicar = fn
  mudar({ novaVersao: true })
}
export function atualizarAgora() {
  if (aplicar) aplicar()
  else location.reload()
}

// Android e computador (Chrome/Edge): o navegador oferece instalar; guardamos o pedido para o nosso botão.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  pedidoInstalar = e as unknown as typeof pedidoInstalar
  mudar({ podeInstalar: true })
})
window.addEventListener('appinstalled', () => {
  pedidoInstalar = null
  mudar({ podeInstalar: false })
})

export async function instalarAgora() {
  if (!pedidoInstalar) return false
  await pedidoInstalar.prompt()
  const r = await pedidoInstalar.userChoice
  pedidoInstalar = null
  mudar({ podeInstalar: false })
  return r.outcome === 'accepted'
}

export const jaInstalado = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const ehIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function useAtualizacao() {
  const [e, setE] = useState(estado)
  useEffect(() => {
    ouvintes.add(setE)
    return () => {
      ouvintes.delete(setE)
    }
  }, [])
  return e
}
