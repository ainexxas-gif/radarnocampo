import { useNavigate } from 'react-router-dom'

/**
 * Voltar/fechar sempre retorna para a tela de onde a pessoa veio.
 * Guardamos o caminho de cada passo do histórico (o roteador numera os passos em history.state.idx).
 */
const pilha: string[] = []
const passo = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0

export function registrarTela(caminho: string) {
  const i = passo()
  pilha[i] = caminho
  pilha.length = i + 1
}

/** Caminho da tela anterior dentro do app (null se abriu direto por link ou recarregou). */
export function telaAnterior(): string | null {
  const i = passo()
  return i > 0 ? (pilha[i - 1] ?? null) : null
}

const soCaminho = (c: string) => c.split('?')[0]

export function useVoltar() {
  const nav = useNavigate()
  return {
    /** Fechar/voltar: volta para a tela anterior; sem histórico, vai para o destino padrão. */
    voltar(padrao: string) {
      if (telaAnterior() != null) nav(-1)
      else nav(padrao, { replace: true })
    },
    /** Depois de salvar/excluir: se o destino é a tela anterior, volta para ela (sem duplicar no histórico). */
    concluir(destino: string) {
      const ant = telaAnterior()
      if (ant != null && soCaminho(ant) === soCaminho(destino)) {
        if (ant !== destino) window.addEventListener('popstate', () => setTimeout(() => nav(destino, { replace: true }), 0), { once: true })
        nav(-1)
      } else nav(destino, { replace: true })
    },
  }
}
