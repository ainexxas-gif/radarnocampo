import { getMeta, setMeta, db } from './db'

/**
 * Relatório pendente: a visita vai sendo guardada no aparelho enquanto o técnico preenche.
 * Se o app fechar, a bateria acabar ou ele sair da tela, nada se perde: o relatório fica
 * pendente no Início para terminar depois. Só existe um pendente por vez.
 */
export interface FotoRascunho {
  id: string
  dados: ArrayBuffer
  lat: number | null
  lng: number | null
  tirada_em: string
}
export interface Rascunho {
  visitaId: string | null
  f: Record<string, string>
  respostas: Record<string, unknown>
  checkin: { lat: number; lng: number; precisao: number; em: string } | null
  fotos: FotoRascunho[]
  etapa: 'local' | 'assunto' | 'form'
  atualizado: string
}

const CHAVE = 'rascunho_visita'

export async function lerRascunho(): Promise<Rascunho | null> {
  const r = (await getMeta<Rascunho>(CHAVE)) ?? null
  if (!r) return null
  // Fica guardado até o fim do dia seguinte
  const limite = new Date(r.atualizado)
  limite.setDate(limite.getDate() + 2)
  limite.setHours(0, 0, 0, 0)
  if (Date.now() > limite.getTime()) {
    await apagarRascunho()
    return null
  }
  return r
}

export const guardarRascunho = (r: Rascunho) => setMeta(CHAVE, { ...r, atualizado: new Date().toISOString() })
export const apagarRascunho = () => db.meta.delete(CHAVE)
