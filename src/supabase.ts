import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { modoOffline } from './offline'

/**
 * Endereço e chave pública do Supabase.
 * Podem vir do build (variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY)
 * ou ser colados na tela Configurações (ficam guardados no aparelho).
 * A chave "anon"/"publishable" é pública por natureza: quem protege os dados
 * são as regras de segurança (RLS) do banco.
 */
const LS_URL = 'radarnocampo.supabase_url'
const LS_KEY = 'radarnocampo.supabase_key'

function lerLS(k: string) {
  try {
    return localStorage.getItem(k) || ''
  } catch {
    return ''
  }
}

/** Aceita o endereço colado com /rest/v1/ no fim e deixa só a raiz do projeto. */
export function limparUrl(u: string) {
  return u.trim().replace(/\/(rest|auth)\/v1\/?.*$/, '').replace(/\/+$/, '')
}

/** true quando o servidor vem embutido na publicação (caso normal do produto). */
export const servidorFixo = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export function configSupabase() {
  // Servidor embutido sempre vence: o cliente final nunca precisa (nem consegue) trocar.
  if (servidorFixo) return { url: limparUrl(import.meta.env.VITE_SUPABASE_URL), key: import.meta.env.VITE_SUPABASE_ANON_KEY as string }
  return {
    url: limparUrl(lerLS(LS_URL)),
    key: lerLS(LS_KEY),
  }
}

export function salvarConfigSupabase(url: string, key: string) {
  localStorage.setItem(LS_URL, limparUrl(url))
  localStorage.setItem(LS_KEY, key.trim())
  cliente = null
}

let cliente: SupabaseClient | null = null

export function supabase(): SupabaseClient | null {
  if (cliente) return cliente
  const { url, key } = configSupabase()
  if (!url || !key) return null
  cliente = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: !modoOffline() } })
  return cliente
}
