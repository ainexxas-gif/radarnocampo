import { ativos, db, ehAgendada } from './db'
import { baixarArquivo, dataArquivo, montarExcel, type Celula } from './excel'
import { MODELOS, modelo, textoValor, visivel, type Respostas } from './relatorios'
import { TIPOS_VISITA } from './util'

const dataBr = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '')
const horaBr = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '')
const num = (v: unknown): Celula => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : null)

/** Agenda completa (agendadas e realizadas) em Excel. */
export async function excelVisitas() {
  const visitas = ativos(await db.visitas.toArray()).sort((a, b) => b.data_hora.localeCompare(a.data_hora))
  const clientes = new Map((await db.clientes.toArray()).map((c) => [c.id, c]))
  const props = new Map((await db.propriedades.toArray()).map((p) => [p.id, p]))
  const talhoes = new Map((await db.talhoes.toArray()).map((t) => [t.id, t]))
  const base = (v: (typeof visitas)[number]) => {
    const p = v.propriedade_id ? props.get(v.propriedade_id) : undefined
    return [
      dataBr(v.data_hora),
      horaBr(v.data_hora),
      clientes.get(v.cliente_id)?.nome ?? '',
      p?.nome ?? '',
      v.talhao_id ? (talhoes.get(v.talhao_id)?.nome ?? '') : p ? 'Propriedade inteira' : '',
      ehAgendada(v) ? 'Agendada' : 'Realizada',
    ]
  }
  // Uma aba por relatório (assunto), com uma coluna para cada pergunta do relatório
  const abasRelatorio = MODELOS.flatMap((m) => {
    const doAssunto = visitas.filter((v) => v.assunto === m.id && !ehAgendada(v))
    if (!doAssunto.length) return []
    return [
      {
        nome: m.nome,
        colunas: ['Data', 'Hora', 'Cliente', 'Propriedade', 'Talhão', 'Situação', ...m.campos.map((c) => c.rotulo.replace(/\?$/, '')), 'Complemento'],
        linhas: doAssunto.map((v) => {
          const r = (v.respostas ?? {}) as Respostas
          return [...base(v), ...m.campos.map((c) => (visivel(c, r) ? textoValor(c, r[c.id]) : '')), v.observacoes ?? '']
        }),
      },
    ]
  })
  const linhas = visitas.map((v) => {
    const p = v.propriedade_id ? props.get(v.propriedade_id) : undefined
    return [
      dataBr(v.data_hora),
      horaBr(v.data_hora),
      clientes.get(v.cliente_id)?.nome ?? '',
      p?.nome ?? '',
      v.talhao_id ? (talhoes.get(v.talhao_id)?.nome ?? '') : p ? 'Propriedade inteira' : '',
      [p?.municipio, p?.uf].filter(Boolean).join(' - '),
      p?.safra ?? '',
      TIPOS_VISITA[v.tipo] ?? v.tipo,
      modelo(v.assunto)?.nome ?? '',
      ehAgendada(v) ? 'Agendada' : 'Realizada',
      v._sync ? 'Não' : 'Sim',
      horaBr(v.checkin_em),
      horaBr(v.checkout_em),
      v.checkin_lat != null && v.checkin_lng != null ? `${v.checkin_lat.toFixed(6)}, ${v.checkin_lng.toFixed(6)}` : '',
      v.nota_agenda ?? '',
      v.observacoes ?? '',
      v.recomendacoes ?? '',
      v.proxima_visita ? new Date(v.proxima_visita + (v.proxima_visita.length <= 10 ? 'T12:00' : '')).toLocaleDateString('pt-BR') : '',
    ]
  })
  baixarArquivo(
    montarExcel([
      {
        nome: 'Visitas',
        colunas: ['Data', 'Hora', 'Cliente', 'Propriedade', 'Talhão', 'Município', 'Safra', 'Tipo', 'Assunto', 'Situação', 'Enviada', 'Check-in', 'Check-out', 'Local do check-in', 'Lembrete', 'Complemento', 'Recomendações', 'Próxima visita'],
        linhas,
      },
      ...abasRelatorio,
    ]),
    `Radar no Campo - Visitas - ${dataArquivo()}.xlsx`,
  )
}

/** Recomendações de correção e adubação em Excel. */
export async function excelRecomendacoes() {
  const recs = ativos(await db.analises_solo.toArray()).sort((a, b) => (b.data_coleta ?? '').localeCompare(a.data_coleta ?? ''))
  const clientes = new Map((await db.clientes.toArray()).map((c) => [c.id, c.nome]))
  const props = new Map((await db.propriedades.toArray()).map((p) => [p.id, p]))
  const talhoes = new Map((await db.talhoes.toArray()).map((t) => [t.id, t]))
  const linhas = recs.map((a) => {
    const r = (a.recomendacao ?? {}) as Record<string, Record<string, unknown> | string | undefined>
    const cal = (r.calagem ?? {}) as Record<string, unknown>
    const ges = (r.gessagem ?? {}) as Record<string, unknown>
    const ad = (r.adubacao ?? {}) as Record<string, unknown>
    const p = a.propriedade_id ? props.get(a.propriedade_id) : undefined
    const t = a.talhao_id ? talhoes.get(a.talhao_id) : undefined
    const area = t?.area_ha ?? p?.area_total_ha ?? null
    return [
      a.data_coleta ? new Date(a.data_coleta + 'T12:00').toLocaleDateString('pt-BR') : '',
      (a.cliente_id && clientes.get(a.cliente_id)) || (p?.cliente_id && clientes.get(p.cliente_id)) || '',
      p?.nome ?? '',
      t?.nome ?? (p ? 'Propriedade inteira' : ''),
      num(area),
      a.identificacao ?? '',
      a.laboratorio ?? '',
      r.modo === 'direto' ? 'Doses informadas' : 'Pelo laudo',
      num(cal.v_alvo),
      num(cal.prnt),
      num(cal.nc_t_ha),
      ges.indicado ? 'Sim' : 'Não',
      num(ges.dose_kg_ha),
      typeof ad.cultura === 'string' ? ad.cultura : '',
      num(ad.prod_t_ha),
      typeof ad.classe_p === 'string' ? ad.classe_p : '',
      typeof ad.classe_k === 'string' ? ad.classe_k : '',
      num(ad.p2o5_total),
      num(ad.k2o_total),
      typeof ad.formula === 'string' ? ad.formula : '',
      num(ad.dose_formula_kg_ha),
      num(ad.kcl_kg_ha),
      a.observacoes ?? '',
    ]
  })
  baixarArquivo(
    montarExcel([
      {
        nome: 'Recomendações',
        colunas: ['Data da coleta', 'Cliente', 'Propriedade', 'Talhão', 'Área (ha)', 'Amostra', 'Laboratório', 'Modo', 'V% alvo', 'PRNT %', 'Calcário (t/ha)', 'Gesso indicado', 'Gesso (kg/ha)', 'Cultura', 'Produtividade (t/ha)', 'Classe P', 'Classe K', 'P₂O₅ total (kg/ha)', 'K₂O total (kg/ha)', 'Fórmula', 'Dose da fórmula (kg/ha)', 'KCl (kg/ha)', 'Observação'],
        linhas,
      },
    ]),
    `Radar no Campo - Recomendações - ${dataArquivo()}.xlsx`,
  )
}
