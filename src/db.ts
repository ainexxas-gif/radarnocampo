import Dexie, { type EntityTable } from 'dexie'

/** Campos que todo registro sincronizável tem. */
export interface Base {
  id: string
  org_id: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  /** 1 = alterado no aparelho e ainda não enviado ao servidor */
  _sync: 0 | 1
}

export interface Cliente extends Base {
  nome: string
  cpf_cnpj: string | null
  telefone: string | null
  email: string | null
  municipio: string | null
  uf: string | null
  observacoes: string | null
  /** cliente (já compra) ou prospect (ainda não) */
  status?: 'cliente' | 'prospect' | null
  inscricao_estadual?: string | null
  cultura_principal?: string | null
  culturas_secundarias?: string[] | null
  cep?: string | null
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  complemento?: string | null
}

export interface Propriedade extends Base {
  cliente_id: string
  nome: string
  municipio: string | null
  uf: string | null
  area_total_ha: number | null
  /** Safra em que a propriedade está sendo acompanhada, ex.: 2026/27 */
  safra: string | null
  /** Cultura principal da safra (usada quando não há talhões) */
  cultura: string | null
  lat: number | null
  lng: number | null
  observacoes: string | null
}

export interface Talhao extends Base {
  propriedade_id: string
  nome: string
  area_ha: number | null
  cultura: string | null
  safra: string | null
  lat: number | null
  lng: number | null
  observacoes: string | null
}

export type TipoVisita = 'tecnica' | 'relacionamento' | 'negocio'

export interface Visita extends Base {
  cliente_id: string
  propriedade_id: string | null
  talhao_id: string | null
  tipo: TipoVisita
  data_hora: string
  checkin_lat: number | null
  checkin_lng: number | null
  checkin_precisao_m: number | null
  /** Hora do check-in (abriu a visita) e do check-out (salvou o relatório) */
  checkin_em?: string | null
  checkout_lat?: number | null
  checkout_lng?: number | null
  checkout_em?: string | null
  /** Assunto da visita técnica (id do modelo em relatorios.ts) e as respostas do relatório */
  assunto?: string | null
  respostas?: Record<string, unknown> | null
  /** agendada = planejada e ainda não feita; realizada (ou vazio, nas antigas) = relatório salvo */
  status?: 'agendada' | 'realizada' | null
  /** lembrete escrito ao agendar */
  nota_agenda?: string | null
  estadio: string | null
  observacoes: string | null
  recomendacoes: string | null
  produtos_interesse: string | null
  valor_estimado: number | null
  proxima_visita: string | null
}

export interface Foto extends Base {
  visita_id: string
  caminho: string | null
  lat: number | null
  lng: number | null
  tirada_em: string
  /** imagem guardada no aparelho em bytes (não vai para a tabela, vai para o Storage).
   *  Bytes e não Blob: no iPhone o Safari perde Blobs guardados no IndexedDB (WebKitBlobResource erro 1). */
  dados?: ArrayBuffer
  /** formato antigo (até v0.8): pode estar ilegível no iPhone */
  blob?: Blob
}

/** Imagem da foto guardada no aparelho, se houver. */
export function fotoBlob(f: { dados?: ArrayBuffer; blob?: Blob }): Blob | undefined {
  if (f.dados) return new Blob([f.dados], { type: 'image/jpeg' })
  return f.blob
}

/** Resultado do laboratório para uma camada (unidades do laudo: cmolc/dm³, mg/dm³, g/dm³, %). */
export interface CamadaSolo {
  ph_cacl2?: number | null
  ph_agua?: number | null
  p_mehlich?: number | null // mg/dm³
  p_resina?: number | null // mg/dm³
  k?: number | null // mg/dm³
  ca?: number | null // cmolc/dm³
  mg?: number | null // cmolc/dm³
  al?: number | null // cmolc/dm³
  h_al?: number | null // cmolc/dm³
  s?: number | null // mg/dm³
  mo?: number | null // g/dm³
  argila?: number | null // %
}

export interface AnaliseSolo extends Base {
  cliente_id: string
  propriedade_id: string
  talhao_id: string | null
  safra: string | null
  cultura: string | null
  data_coleta: string | null
  laboratorio: string | null
  identificacao: string | null
  camadas: Record<string, CamadaSolo>
  /** Parâmetros e resultado da recomendação (calagem, gessagem, adubação), conforme revisado pelo consultor */
  recomendacao: Record<string, unknown> | null
  observacoes: string | null
}

export type CategoriaProduto = 'inseticida' | 'fungicida' | 'herbicida' | 'foliar' | 'adubo' | 'variedade'

/** Cadastro de produtos da empresa (o "CRM" de insumos): usado nas recomendações e nos relatórios. */
export interface ProdutoCad extends Base {
  categoria: CategoriaProduto
  nome: string
  ativo: string | null
  fornecedor: string | null
  dose_ha: string | null
  observacoes: string | null
}

export interface Meta {
  chave: string
  valor: unknown
}

export const db = new Dexie('radarnocampo') as Dexie & {
  clientes: EntityTable<Cliente, 'id'>
  propriedades: EntityTable<Propriedade, 'id'>
  talhoes: EntityTable<Talhao, 'id'>
  visitas: EntityTable<Visita, 'id'>
  fotos: EntityTable<Foto, 'id'>
  analises_solo: EntityTable<AnaliseSolo, 'id'>
  produtos: EntityTable<ProdutoCad, 'id'>
  meta: EntityTable<Meta, 'chave'>
}

db.version(1).stores({
  clientes: 'id, nome, _sync, updated_at',
  propriedades: 'id, cliente_id, _sync, updated_at',
  talhoes: 'id, propriedade_id, _sync, updated_at',
  visitas: 'id, cliente_id, propriedade_id, talhao_id, data_hora, _sync, updated_at',
  fotos: 'id, visita_id, _sync, updated_at',
  meta: 'chave',
})
db.version(2).stores({
  analises_solo: 'id, cliente_id, propriedade_id, talhao_id, _sync, updated_at',
})
db.version(3).stores({
  produtos: 'id, categoria, nome, _sync, updated_at',
})

export const TABELAS = ['clientes', 'propriedades', 'talhoes', 'visitas', 'fotos', 'analises_solo', 'produtos'] as const
/** Tabelas novas: se o SQL delas ainda não rodou no Supabase, a sincronização das outras continua. */
export const TABELAS_NOVAS: readonly string[] = ['analises_solo', 'produtos']
export type NomeTabela = (typeof TABELAS)[number]

export function novoId(): string {
  return crypto.randomUUID()
}

export async function getMeta<T>(chave: string): Promise<T | undefined> {
  return (await db.meta.get(chave))?.valor as T | undefined
}

export async function setMeta(chave: string, valor: unknown) {
  await db.meta.put({ chave, valor })
}

/** Cria ou atualiza um registro localmente e marca para sincronizar. */
export async function salvar<T extends Base>(tabela: NomeTabela, dados: Partial<T> & { id?: string }): Promise<string> {
  const agora = new Date().toISOString()
  const t = db.table(tabela)
  const existente = dados.id ? await t.get(dados.id) : undefined
  const org_id = existente?.org_id ?? (await getMeta<string>('org_id')) ?? null
  const registro = {
    ...existente,
    ...dados,
    id: dados.id ?? novoId(),
    org_id,
    created_at: existente?.created_at ?? agora,
    updated_at: agora,
    deleted_at: existente?.deleted_at ?? null,
    _sync: 1,
  }
  await t.put(registro)
  agendarSync()
  return registro.id
}

/** Exclusão lógica: o registro some das telas e a exclusão é sincronizada. */
export async function excluir(tabela: NomeTabela, id: string) {
  const agora = new Date().toISOString()
  await db.table(tabela).update(id, { deleted_at: agora, updated_at: agora, _sync: 1 })
  agendarSync()
}

export async function restaurar(tabela: NomeTabela, id: string) {
  await db.table(tabela).update(id, { deleted_at: null, updated_at: new Date().toISOString(), _sync: 1 })
  agendarSync()
}

// Evita import circular: sync.ts registra a função aqui.
let _agendar: () => void = () => {}
export function registrarAgendadorSync(fn: () => void) {
  _agendar = fn
}
function agendarSync() {
  _agendar()
}

export const ativos = <T extends Base>(lista: T[]) => lista.filter((r) => !r.deleted_at)

/** A visita ainda está só planejada? (as antigas, sem status, já foram feitas) */
export const ehAgendada = (v: { status?: string | null }) => v.status === 'agendada'

