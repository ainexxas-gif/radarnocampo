import type { CamadaSolo } from './db'

/**
 * Cálculos de fertilidade do solo (Cerrado).
 * Unidades do laudo: Ca, Mg, Al, H+Al em cmolc/dm³; K, P e S em mg/dm³; MO em g/dm³; argila em %.
 * Os métodos e valores padrão ficam aqui, num lugar só, para o consultor revisar.
 */

export const CAMADAS = ['0-20', '20-40'] as const

export const CAMPOS_SOLO: { chave: keyof CamadaSolo; rotulo: string; unidade: string }[] = [
  { chave: 'ph_cacl2', rotulo: 'pH (CaCl₂)', unidade: '' },
  { chave: 'ca', rotulo: 'Cálcio (Ca)', unidade: 'cmolc/dm³' },
  { chave: 'mg', rotulo: 'Magnésio (Mg)', unidade: 'cmolc/dm³' },
  { chave: 'k', rotulo: 'Potássio (K)', unidade: 'mg/dm³' },
  { chave: 'al', rotulo: 'Alumínio (Al)', unidade: 'cmolc/dm³' },
  { chave: 'h_al', rotulo: 'H + Al', unidade: 'cmolc/dm³' },
  { chave: 'p_mehlich', rotulo: 'Fósforo (P Mehlich)', unidade: 'mg/dm³' },
  { chave: 's', rotulo: 'Enxofre (S)', unidade: 'mg/dm³' },
  { chave: 'mo', rotulo: 'Matéria orgânica', unidade: 'g/dm³' },
  { chave: 'argila', rotulo: 'Argila', unidade: '%' },
]

const n = (v: number | null | undefined) => (typeof v === 'number' && isFinite(v) ? v : null)

export interface Indices {
  k_cmolc: number | null
  sb: number | null
  ctc: number | null
  ctc_efetiva: number | null
  v: number | null
  m: number | null
  ca_mg: number | null
}

/** CTC, soma de bases, V% e m% a partir do laudo. */
export function indices(c: CamadaSolo): Indices {
  const ca = n(c.ca), mg = n(c.mg), k = n(c.k), al = n(c.al), hal = n(c.h_al)
  const kc = k == null ? null : k / 391 // mg/dm³ → cmolc/dm³
  const sb = ca == null || mg == null || kc == null ? null : ca + mg + kc
  const ctc = sb == null || hal == null ? null : sb + hal
  const ctce = sb == null || al == null ? null : sb + al
  return {
    k_cmolc: kc,
    sb,
    ctc,
    ctc_efetiva: ctce,
    v: sb != null && ctc ? (sb / ctc) * 100 : null,
    m: al != null && ctce ? (al / ctce) * 100 : null,
    ca_mg: ca != null && mg ? ca / mg : null,
  }
}

export interface ParamCalagem {
  v_alvo: number // %
  prnt: number // %
  profundidade: number // cm
}

export const PADRAO_CALAGEM: ParamCalagem = { v_alvo: 60, prnt: 85, profundidade: 20 }

/** Saturação por bases: NC (t/ha) = (V2 − V1) × CTC / 100 × 100/PRNT × prof/20. */
export function calagemSaturacao(c: CamadaSolo, p: ParamCalagem): number | null {
  const i = indices(c)
  if (i.v == null || i.ctc == null || !p.prnt) return null
  const nc = ((p.v_alvo - i.v) * i.ctc) / 100
  return Math.max(0, nc * (100 / p.prnt) * (p.profundidade / 20))
}

/**
 * Embrapa Cerrado (Al e Ca+Mg), em t/ha de calcário PRNT 100, corrigido pelo PRNT:
 * argila > 15%: NC = 2 × Al + [2 − (Ca + Mg)]; argila ≤ 15%: o maior entre 2 × Al e 2 − (Ca + Mg).
 */
export function calagemAlCaMg(c: CamadaSolo, p: ParamCalagem): number | null {
  const al = n(c.al), ca = n(c.ca), mg = n(c.mg), arg = n(c.argila)
  if (al == null || ca == null || mg == null || !p.prnt) return null
  const falta = Math.max(0, 2 - (ca + mg))
  const nc = arg != null && arg <= 15 ? Math.max(2 * al, falta) : 2 * al + falta
  return Math.max(0, nc * (100 / p.prnt) * (p.profundidade / 20))
}

export interface ResultadoGesso {
  indicado: boolean
  motivo: string
  dose_kg: number | null
}

/**
 * Gessagem (Embrapa Cerrado, culturas anuais): indicada quando a camada 20-40 tem
 * Ca < 0,5 cmolc/dm³, Al > 0,5 cmolc/dm³ ou m% > 20%. Dose (kg/ha) = 50 × argila (%).
 */
export function gessagem(sub: CamadaSolo | undefined, fator = 50): ResultadoGesso {
  if (!sub) return { indicado: false, motivo: 'Sem análise da camada 20-40.', dose_kg: null }
  const i = indices(sub)
  const ca = n(sub.ca), al = n(sub.al), arg = n(sub.argila)
  const motivos: string[] = []
  if (ca != null && ca < 0.5) motivos.push('Ca abaixo de 0,5')
  if (al != null && al > 0.5) motivos.push('Al acima de 0,5')
  if (i.m != null && i.m > 20) motivos.push('m% acima de 20%')
  if (ca == null && al == null) return { indicado: false, motivo: 'Preencha Ca e Al da camada 20-40.', dose_kg: null }
  if (!motivos.length) return { indicado: false, motivo: 'Subsolo sem restrição: gesso não indicado.', dose_kg: null }
  return {
    indicado: true,
    motivo: motivos.join(', ') + ' no 20-40.',
    dose_kg: arg != null ? fator * arg : null,
  }
}

export const fmt = (v: number | null | undefined, casas = 1) =>
  v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

/** Lê número digitado com vírgula ou ponto. */
export function numero(t: string): number | null {
  const s = t.trim().replace(/\s/g, '').replace(',', '.')
  if (!s) return null
  const v = Number(s)
  return isFinite(v) ? v : null
}

// ---------------------------------------------------------------------------
// Adubação (P e K) · padrões Embrapa Cerrado, todos editáveis na tela
// P: interpretação Mehlich-1 por argila e manutenção por produtividade (Circular Técnica 33, 2016);
//    corretiva = [(23 − 0,28 × argila) − P] × 2,43 × e^(0,0483 × argila) (mesma circular, 80% da produção).
// K: interpretação e corretiva por argila (Circular Técnica 33, 1996); manutenção 20 kg K2O por t de soja.
// ---------------------------------------------------------------------------

export type ClasseP = 'Muito baixo' | 'Baixo' | 'Médio' | 'Adequado' | 'Alto' | 'Muito alto'
const LIMITES_P: { ate: number; lim: number[] }[] = [
  { ate: 15, lim: [6, 12, 18, 25, 40] },
  { ate: 35, lim: [5, 10, 15, 20, 35] },
  { ate: 60, lim: [3, 5, 8, 12, 18] },
  { ate: Infinity, lim: [2, 3, 4, 6, 9] },
]
const NOMES_P: ClasseP[] = ['Muito baixo', 'Baixo', 'Médio', 'Adequado', 'Alto', 'Muito alto']

export function classeP(p: number | null | undefined, argila: number | null | undefined): ClasseP | null {
  if (p == null || argila == null) return null
  const lim = LIMITES_P.find((l) => argila <= l.ate)!.lim
  const i = lim.findIndex((x) => p <= x)
  return NOMES_P[i === -1 ? 5 : i]
}

/** P2O5 (kg/ha) para subir o P até o nível crítico (80% da produção), em solo com até 70% de argila. */
export function pCorretiva(p: number | null | undefined, argila: number | null | undefined): number | null {
  if (p == null || argila == null) return null
  const arg = Math.min(argila, 70)
  const alvo = 23 - 0.28 * arg
  return Math.max(0, Math.round(((alvo - p) * 2.43 * Math.exp(0.0483 * arg)) / 5) * 5)
}

export type ClasseK = 'Baixo' | 'Médio' | 'Bom'
export function classeK(k: number | null | undefined, argila: number | null | undefined): ClasseK | null {
  if (k == null) return null
  const arenoso = argila != null && argila < 20
  const [b, m] = arenoso ? [15, 30] : [25, 50]
  return k <= b ? 'Baixo' : k <= m ? 'Médio' : 'Bom'
}

/** K2O corretiva total a lanço (kg/ha). */
export function kCorretiva(k: number | null | undefined, argila: number | null | undefined): number | null {
  const c = classeK(k, argila)
  if (!c) return null
  const arenoso = argila != null && argila < 20
  return c === 'Baixo' ? (arenoso ? 50 : 100) : c === 'Médio' ? (arenoso ? 25 : 50) : 0
}

/** Exportação usada na manutenção (kg por tonelada de grão). Milho K2O é estimativa: confira. */
export const MANUTENCAO: Record<string, { p: number; k: number; prod: number }> = {
  soja: { p: 15, k: 20, prod: 4 },
  milho: { p: 5, k: 6, prod: 9 },
}
export const manutencaoDe = (cultura: string | null | undefined) => MANUTENCAO[semAcentoMin(cultura ?? '').includes('milho') ? 'milho' : 'soja']
const semAcentoMin = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** P2O5 de manutenção: P alto rende 1,5 vez (aplica 2/3); muito alto, nada. */
export function pManutencao(classe: ClasseP | null, prod: number, kgPorT: number): number {
  if (classe === 'Muito alto') return 0
  const base = prod * kgPorT
  return Math.round(classe === 'Alto' ? base / 1.5 : base)
}

/** Lê fórmula N-P-K (ex.: 02-20-18) e devolve os teores em %. */
export function lerFormula(t: string): { n: number; p: number; k: number } | null {
  const m = t.trim().match(/^(\d{1,2}(?:[.,]\d)?)\D+(\d{1,2}(?:[.,]\d)?)\D+(\d{1,2}(?:[.,]\d)?)$/)
  if (!m) return null
  const [n, p, k] = m.slice(1).map((x) => Number(x.replace(',', '.')))
  return { n, p, k }
}
