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
  const { data, error } = await sb.functions.invoke('convidar', { body: { ...corpo, site } })
  if (error) {
    // Mensagem amigável vinda da função, quando houver
    try {
      const j = await (error as { context?: Response }).context?.json()
      if (j?.erro) return { erro: j.erro }
    } catch {
      /* sem corpo */
    }
    return { erro: /Failed to send|fetch/i.test(error.message) ? 'A função "convidar" ainda não foi publicada no Supabase (veja docs/CONVITES.md).' : error.message }
  }
  return data
}

export const PAPEIS: Record<string, string> = { admin: 'Administrador', gestor: 'Gestor', tecnico: 'Técnico', assistente: 'Assistente' }
