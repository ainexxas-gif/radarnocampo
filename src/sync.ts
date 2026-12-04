import { modoOffline, podeUsarRede } from './offline'
import { db, getMeta, setMeta, registrarAgendadorSync, TABELAS, TABELAS_NOVAS, type NomeTabela, fotoBlob } from './db'
import { supabase } from './supabase'

export type EstadoSync = {
  rodando: boolean
  ultimoSync: string | null
  erro: string | null
}

let estado: EstadoSync = { rodando: false, ultimoSync: null, erro: null }
const ouvintes = new Set<(e: EstadoSync) => void>()

export function ouvirSync(fn: (e: EstadoSync) => void) {
  ouvintes.add(fn)
  fn(estado)
  return () => {
    ouvintes.delete(fn)
  }
}
function setEstado(p: Partial<EstadoSync>) {
  estado = { ...estado, ...p }
  ouvintes.forEach((f) => f(estado))
}

/** Remove campos que só existem no aparelho antes de enviar. */
function limpar(r: Record<string, unknown>) {
  const { _sync, blob, dados, ...resto } = r
  void _sync
  void blob
  void dados
  return resto
}

async function garantirOrg(): Promise<string | null> {
  const sb = supabase()
  if (!sb) return null
  const { data: sessao } = await sb.auth.getSession()
  if (!sessao.session) return null
  let org: string | null = (await getMeta<string>("org_id")) ?? null
  if (org) return org
  const { data, error } = await sb.from('membros').select('org_id').eq('user_id', sessao.session.user.id).limit(1)
  if (error) throw error
  org = data?.[0]?.org_id ?? null
  if (org) {
    await setMeta('org_id', org)
    // Registros criados antes do login passam a pertencer à empresa do usuário.
    for (const t of TABELAS) {
      await db.table(t).filter((r) => !r.org_id).modify({ org_id: org, _sync: 1 })
    }
  }
  return org ?? null
}

/**
 * Fotos antigas guardavam um Blob no IndexedDB. No iPhone o Safari não consegue regravar
 * esses registros ("Error preparing Blob/File data"), o que travava a sincronização.
 * Aqui cada uma vira bytes (ou, se o Safari já perdeu o arquivo, deixa de ter imagem local).
 */
let fotosMigradas = false
async function migrarFotosAntigas() {
  if (fotosMigradas) return
  const antigas = await db.fotos.filter((f) => !!f.blob && !f.dados).toArray()
  for (const f of antigas) {
    let dados: ArrayBuffer | undefined
    try {
      dados = await f.blob!.arrayBuffer()
    } catch {
      dados = undefined
    }
    const { blob, ...resto } = f
    void blob
    const novo = { ...resto, ...(dados ? { dados } : {}) }
    // foto sem imagem e sem cópia na nuvem: não há o que enviar, some da fila
    if (!dados && !f.caminho && f._sync === 1) Object.assign(novo, { deleted_at: new Date().toISOString() })
    await db.fotos.put(novo)
  }
  fotosMigradas = true
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Envia as fotos uma a uma; se uma falhar (sinal fraco), as outras seguem e ela tenta de novo depois. */
async function enviarFotos(org: string): Promise<number> {
  const sb = supabase()!
  const pendentes = await db.fotos.where('_sync').equals(1).toArray()
  let falhas = 0
  for (const f of pendentes) {
    if (f.caminho || f.deleted_at) continue
    const arquivo = fotoBlob(f)
    if (!arquivo) continue
    const caminho = `${org}/${f.visita_id}/${f.id}.jpg`
    let ok = false
    for (let tentativa = 0; tentativa < 3 && !ok; tentativa++) {
      if (tentativa) await espera(1500 * tentativa)
      try {
        const { error } = await sb.storage.from('fotos').upload(caminho, new Blob([await arquivo.arrayBuffer()], { type: 'image/jpeg' }), {
          contentType: 'image/jpeg',
          upsert: true,
        })
        ok = !error
      } catch {
        ok = false
      }
    }
    if (ok) await db.fotos.update(f.id, { caminho })
    else falhas++
  }
  return falhas
}

async function enviar(tabela: NomeTabela) {
  const sb = supabase()!
  const pendentes = await db.table(tabela).where('_sync').equals(1).toArray()
  if (!pendentes.length) return
  // Fotos sem arquivo enviado ainda esperam o upload.
  const prontos = pendentes.filter((r) => r.org_id && (tabela !== 'fotos' || r.caminho || r.deleted_at))
  for (let i = 0; i < prontos.length; i += 200) {
    const lote = prontos.slice(i, i + 200)
    const { error } = await sb.from(tabela).upsert(lote.map(limpar))
    if (error) throw new Error(`Falha ao enviar ${tabela}: ${error.message}`)
    // Só desmarca se não houve nova edição durante o envio.
    await db.transaction('rw', db.table(tabela), async () => {
      for (const r of lote) {
        const atual = await db.table(tabela).get(r.id)
        if (atual && atual.updated_at === r.updated_at) await db.table(tabela).update(r.id, { _sync: 0 })
      }
    })
  }
}

/** Tabela nova cujo SQL ainda não foi rodado no servidor: guarda no aparelho e segue com as outras. */
async function tolerante(tabela: NomeTabela, fn: () => Promise<void>) {
  try {
    await fn()
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (TABELAS_NOVAS.includes(tabela) && /does not exist|could not find the table|schema cache|PGRST205|42P01/i.test(m)) {
      console.warn(`tabela ${tabela} ainda não existe no servidor; fica guardada no aparelho`)
      return
    }
    throw e
  }
}

async function receber(tabela: NomeTabela) {
  const sb = supabase()!
  const chave = 'cursor_' + tabela
  const cursor = (await getMeta<string>(chave)) ?? '1970-01-01T00:00:00Z'
  // Pequena sobreposição para não perder registros gravados ao mesmo tempo.
  const desde = new Date(new Date(cursor).getTime() - 30_000).toISOString()
  let maior = cursor
  for (let pagina = 0; ; pagina++) {
    const { data, error } = await sb
      .from(tabela)
      .select('*')
      .gt('updated_at', desde)
      .order('updated_at')
      .range(pagina * 1000, pagina * 1000 + 999)
    if (error) throw new Error(`Falha ao baixar ${tabela}: ${error.message}`)
    if (!data?.length) break
    await db.transaction('rw', db.table(tabela), async () => {
      for (const r of data) {
        const local = await db.table(tabela).get(r.id)
        if (local?._sync === 1) continue // edição local ainda não enviada vence
        const base = local ? { ...local } : {}
        delete (base as { blob?: unknown }).blob
        await db.table(tabela).put({ ...base, ...r, _sync: 0 })
      }
    })
    maior = data[data.length - 1].updated_at
    if (data.length < 1000) break
  }
  await setMeta(chave, maior)
}

export async function sincronizar(): Promise<void> {
  if (estado.rodando) return
  if (!podeUsarRede()) return
  const sb = supabase()
  if (!sb) return
  setEstado({ rodando: true, erro: null })
  try {
    const org = await garantirOrg()
    if (!org) {
      setEstado({ rodando: false })
      return
    }
    await migrarFotosAntigas()
    const falhasFotos = await enviarFotos(org)
    for (const t of TABELAS) await tolerante(t, () => enviar(t))
    for (const t of TABELAS) await tolerante(t, () => receber(t))
    if (falhasFotos) throw new Error('fotos: Load failed')
    tentativas = 0
    setEstado({ rodando: false, ultimoSync: new Date().toISOString() })
  } catch (e) {
    const tecnico = e instanceof Error ? e.message : String(e)
    console.warn('sincronização:', tecnico)
    setEstado({ rodando: false, erro: mensagemAmigavel(tecnico) })
    tentarDeNovo()
  }
}

/** Nova tentativa sozinha, cada vez esperando um pouco mais (15 s, 30 s, 1 min… até 5 min). */
let tentativas = 0
let retry: ReturnType<typeof setTimeout> | undefined
function tentarDeNovo() {
  clearTimeout(retry)
  const ms = Math.min(15_000 * 2 ** tentativas, 300_000)
  tentativas++
  retry = setTimeout(sincronizar, ms)
}

function mensagemAmigavel(m: string) {
  if (/load failed|failed to fetch|network|fetch|timeout|abort/i.test(m)) return 'O sinal caiu no meio do envio. O app tenta de novo sozinho em instantes, nada se perde.'
  if (/jwt|token|auth|401|403/i.test(m)) return 'Sua sessão expirou. Entre de novo na Conta para continuar enviando.'
  return 'Algo não foi enviado ainda. O app tenta de novo sozinho, nada se perde.'
}

export async function contarPendentes(): Promise<number> {
  let n = 0
  for (const t of TABELAS) n += await db.table(t).where('_sync').equals(1).count()
  return n
}

let timer: ReturnType<typeof setTimeout> | undefined
registrarAgendadorSync(() => {
  clearTimeout(timer)
  timer = setTimeout(sincronizar, 2000)
})

export function iniciarSyncAutomatico() {
  window.addEventListener('online', () => {
    tentativas = 0
    sincronizar()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sincronizar()
  })
  // Ao desligar o modo offline, envia o que ficou guardado; ao ligar, para de renovar o login pela rede
  window.addEventListener('modo-offline', () => {
    const sb = supabase()
    if (modoOffline()) sb?.auth.stopAutoRefresh()
    else {
      sb?.auth.startAutoRefresh()
      sincronizar()
    }
  })
  if (modoOffline()) supabase()?.auth.stopAutoRefresh()
  setInterval(sincronizar, 60_000)
  sincronizar()
}

/** Ao sair da conta, limpa os dados do aparelho (outro usuário pode entrar). */
export async function limparDadosLocais() {
  await Promise.all([...TABELAS.map((t) => db.table(t).clear()), db.meta.clear()])
}
