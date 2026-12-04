import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Acesso = { logado: boolean; superAdmin: boolean; orgId: string | null; papel: string | null; empresa: string | null; ativa: boolean }

/** Quem é o usuário logado: super-admin do produto? admin da empresa? */
export function useAcesso(): Acesso | null {
  const [a, setA] = useState<Acesso | null>(null)
  useEffect(() => {
    let vivo = true
    const sb = supabase()
    if (!sb) {
      setA({ logado: false, superAdmin: false, orgId: null, papel: null, empresa: null, ativa: false })
      return
    }
    const carregar = async () => {
      const { data } = await sb.auth.getSession()
      const u = data.session?.user
      if (!u) {
        if (vivo) setA({ logado: false, superAdmin: false, orgId: null, papel: null, empresa: null, ativa: false })
        return
      }
      const [{ data: sup }, { data: m }] = await Promise.all([
        sb.rpc('sou_super_admin'),
        sb.from('membros').select('org_id, papel, organizacoes(nome, ativo)').eq('user_id', u.id).limit(1),
      ])
      const linha = m?.[0] as { org_id: string; papel: string; organizacoes: { nome: string; ativo: boolean } | null } | undefined
      if (vivo)
        setA({
          logado: true,
          superAdmin: !!sup,
          orgId: linha?.org_id ?? null,
          papel: linha?.papel ?? null,
          empresa: linha?.organizacoes?.nome ?? null,
          ativa: linha?.organizacoes?.ativo ?? false,
        })
    }
    carregar().catch(() => vivo && setA(null))
    const { data } = sb.auth.onAuthStateChange(() => {
      carregar().catch(() => {})
    })
    return () => {
      vivo = false
      data.subscription.unsubscribe()
    }
  }, [])
  return a
}

/** Chama a função "convidar" do servidor. */
export async function chamarConvite(corpo: Record<string, unknown>): Promise<{ ok?: boolean; erro?: string; ja_tinha_conta?: boolean }> {
  const sb = supabase()
  if (!sb) return { erro: 'Sem servidor configurado.' }
  if (!navigator.onLine) return { erro: 'Precisa de internet para enviar convites.' }
  const site = window.location.origin + window.location.pathname
  // Renova a sessão antes (token vencido é recusado pelo Supabase antes de a função rodar)
  await sb.auth.getSession().catch(() => null)
  const { data, error } = await sb.functions.invoke('convidar', { body: { ...corpo, site } })
  if (error) {
    const r = (error as { context?: Response }).context
    const status = r && typeof r.status === 'number' ? r.status : 0
    let texto = ''
    try {
      texto = (await r?.text()) ?? ''
    } catch {
      /* sem corpo */
    }
    let j: { erro?: string; message?: string; msg?: string; error?: string } = {}
    try {
      j = JSON.parse(texto)
    } catch {
      /* não é JSON */
    }
    if (j.erro) return { erro: j.erro }
    const msg = j.message || j.msg || j.error || texto || error.message
    if (status === 404 || /not found/i.test(msg)) return { erro: 'A função "convidar" não foi encontrada no Supabase. Confira se ela foi publicada com esse nome exato.' }
    if (status === 401 || /jwt/i.test(msg))
      return { erro: 'O Supabase barrou o convite antes de enviar (verificação de JWT). Em Edge Functions → convidar → Details, desligue "Verify JWT with legacy secret" e salve.' }
    if (!status || /Failed to send|fetch/i.test(error.message)) return { erro: 'Não foi possível falar com a função "convidar". Confira a internet e se ela foi publicada no Supabase.' }
    return { erro: `Erro ${status} no convite: ${String(msg).slice(0, 200)}` }
  }
  return data
}

export const PAPEIS: Record<string, string> = { admin: 'Administrador', gestor: 'Gestor', tecnico: 'Técnico', assistente: 'Assistente' }
