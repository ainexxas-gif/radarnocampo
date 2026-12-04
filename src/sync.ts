import { modoOffline, podeUsarRede } from './offline'
import { db, getMeta, setMeta, registrarAgendadorSync, TABELAS, type NomeTabela, fotoBlob } from './db'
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

async function enviarFotos(org: string) {
  const sb = supabase()!
  const pendentes = await db.fotos.where('_sync').equals(1).toArray()
  for (const f of pendentes) {
    const arquivo = fotoBlob(f)
    if (arquivo && !f.caminho && !f.deleted_at) {
      const caminho = `${org}/${f.visita_id}/${f.id}.jpg`
      let bytes: ArrayBuffer
      try {
        bytes = await arquivo.arrayBuffer()
      } catch {
        // Foto antiga que o Safari do iPhone perdeu: não dá para recuperar, então não trava a sincronização
        await db.fotos.update(f.id, { deleted_at: new Date().toISOString(), blob: undefined })
        continue
      }
      const { error } = await sb.storage.from('fotos').upload(caminho, new Blob([bytes], { type: 'image/jpeg' }), {
        contentType: 'image/jpeg',
        upsert: true,
      })
      if (error) throw new Error('Falha ao enviar foto: ' + error.message)
      await db.fotos.update(f.id, { caminho })
    }
  }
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
        await db.table(tabela).put({ ...local, ...r, _sync: 0 })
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
    await enviarFotos(org)
    for (const t of TABELAS) await enviar(t)
    for (const t of TABELAS) await receber(t)
    setEstado({ rodando: false, ultimoSync: new Date().toISOString() })
  } catch (e) {
    setEstado({ rodando: false, erro: e instanceof Error ? e.message : String(e) })
  }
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
  window.addEventListener('online', () => sincronizar())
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
