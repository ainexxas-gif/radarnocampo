import { useEffect, useState } from 'react'
import { excluir, restaurar, type NomeTabela } from './db'

/** Avisos rápidos no pé da tela ("Cliente excluído · Desfazer"). */
export type Aviso = { id: number; texto: string; acao?: { rotulo: string; fn: () => void } }

let lista: Aviso[] = []
let seq = 0
const ouvintes = new Set<(l: Aviso[]) => void>()
const emitir = () => ouvintes.forEach((f) => f(lista))

export function fecharAviso(id: number) {
  lista = lista.filter((a) => a.id !== id)
  emitir()
}

export function avisar(texto: string, acao?: Aviso['acao'], ms = 6000) {
  const id = ++seq
  lista = [...lista.slice(-2), { id, texto, acao }]
  emitir()
  setTimeout(() => fecharAviso(id), ms)
}

export function useAvisos() {
  const [l, setL] = useState(lista)
  useEffect(() => {
    ouvintes.add(setL)
    return () => {
      ouvintes.delete(setL)
    }
  }, [])
  return l
}

/** Exclui e oferece "Desfazer" por alguns segundos. */
export async function excluirComDesfazer(tabela: NomeTabela, id: string, texto: string) {
  await excluir(tabela, id)
  avisar(texto, {
    rotulo: 'Desfazer',
    fn: async () => {
      await restaurar(tabela, id)
      avisar('Pronto, restaurado.')
    },
  })
}

/**
 * Botão "voltar" do Android (e do navegador) fecha a janela aberta em vez de sair da tela.
 * Ao abrir, empilha um passo no histórico; voltar consome esse passo e fecha.
 */
export function useFecharNoVoltar(aberto: boolean, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return
    const marca = 'janela-' + Math.random().toString(36).slice(2)
    history.pushState({ ...(history.state ?? {}), janela: marca }, '')
    let consumido = false
    const aoVoltar = () => {
      consumido = true
      fechar()
    }
    window.addEventListener('popstate', aoVoltar)
    return () => {
      window.removeEventListener('popstate', aoVoltar)
      // Fechou pelo botão da tela: tira o passo extra do histórico
      if (!consumido && history.state?.janela === marca) history.back()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])
}
