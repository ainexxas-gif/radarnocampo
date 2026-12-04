// Radar no Campo · função "convidar" (roda no servidor do Supabase, nunca no app)
// Ações:
//   criar_empresa  → só o super-admin: cria a empresa do cliente e convida o responsável
//   convidar       → admin da empresa (ou super-admin): convida um técnico para a empresa
// A chave secreta (service_role) só existe aqui dentro, fornecida pelo próprio Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const resp = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const PAPEIS = ['admin', 'gestor', 'tecnico', 'assistente']
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

// Erros comuns do envio de e-mail, em português
function traduzir(m: string) {
  if (/rate limit|too many/i.test(m))
    return 'Limite de e-mails do Supabase atingido (o e-mail de fábrica manda poucos por hora). Espere uma hora ou configure um SMTP próprio.'
  if (/not authorized|sending|smtp|email address/i.test(m))
    return 'O Supabase não conseguiu mandar o e-mail. O e-mail de fábrica só entrega para os e-mails da sua equipe no Supabase: configure um SMTP próprio (ex.: Resend) para convidar outras pessoas.'
  return m
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return resp({ erro: 'Use POST' }, 405)
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const servico = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const auth = req.headers.get('Authorization') ?? ''

    // Quem está pedindo (com as permissões dele)
    const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: auth } } })
    const { data: eu, error: erroEu } = await comoUsuario.auth.getUser()
    if (erroEu || !eu.user) return resp({ erro: 'Entre no app de novo e tente outra vez.' }, 401)

    const admin = createClient(url, servico, { auth: { persistSession: false } })
    const corpo = await req.json()
    const email = String(corpo.email ?? '').trim().toLowerCase()
    const nome = String(corpo.nome ?? '').trim() || null
    const site = typeof corpo.site === 'string' && /^https?:\/\//.test(corpo.site) ? corpo.site : undefined
    if (!emailOk(email)) return resp({ erro: 'E-mail inválido.' }, 400)

    const { data: souSuper } = await comoUsuario.rpc('sou_super_admin')
    let orgId: string
    let papel: string

    if (corpo.acao === 'criar_empresa') {
      if (!souSuper) return resp({ erro: 'Só o administrador do Radar no Campo pode criar empresas.' }, 403)
      const empresa = String(corpo.empresa ?? '').trim()
      if (!empresa) return resp({ erro: 'Informe o nome da empresa.' }, 400)
      const plano = corpo.plano === 'revenda' ? 'revenda' : 'consultor'
      const limite = Math.max(1, Math.min(500, Number(corpo.limite_usuarios) || 1))
      const { data: org, error } = await admin
        .from('organizacoes')
        .insert({ nome: empresa, plano, limite_usuarios: limite, criado_por: eu.user.id })
        .select('id')
        .single()
      if (error) throw error
      orgId = org.id
      papel = 'admin'
    } else if (corpo.acao === 'convidar') {
      orgId = String(corpo.org_id ?? '')
      papel = PAPEIS.includes(corpo.papel) ? corpo.papel : 'tecnico'
      const { data: souAdmin } = await comoUsuario.rpc('sou_admin_da', { org: orgId })
      if (!souSuper && !souAdmin) return resp({ erro: 'Só o administrador da empresa pode convidar.' }, 403)
      const { data: org } = await admin.from('organizacoes').select('limite_usuarios, ativo').eq('id', orgId).single()
      if (!org) return resp({ erro: 'Empresa não encontrada.' }, 404)
      if (!org.ativo) return resp({ erro: 'Empresa suspensa. Fale com o suporte.' }, 403)
      const { count: nMembros } = await admin.from('membros').select('*', { count: 'exact', head: true }).eq('org_id', orgId)
      const { count: nConvites } = await admin
        .from('convites')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId)
        .is('aceito_em', null)
      if ((nMembros ?? 0) + (nConvites ?? 0) >= org.limite_usuarios)
        return resp({ erro: `O plano permite ${org.limite_usuarios} usuário(s). Para convidar mais, fale com o suporte.` }, 403)
    } else {
      return resp({ erro: 'Ação desconhecida.' }, 400)
    }

    // Convite anterior ainda pendente para o mesmo e-mail é substituído
    await admin.from('convites').delete().ilike('email', email).is('aceito_em', null)
    const { data: convite, error: erroConv } = await admin
      .from('convites')
      .insert({ org_id: orgId, email, nome, papel, convidado_por: eu.user.id })
      .select('id')
      .single()
    if (erroConv) throw erroConv

    const { error: erroInv } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: site, data: { nome } })
    if (erroInv) {
      // Já tem conta: liga direto na empresa
      if (/already|registered|exists/i.test(erroInv.message)) {
        let usuario: { id: string } | undefined
        for (let page = 1; page <= 20 && !usuario; page++) {
          const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 })
          usuario = data.users.find((u) => u.email?.toLowerCase() === email)
          if (data.users.length < 200) break
        }
        if (!usuario) throw erroInv
        await admin.from('membros').upsert({ org_id: orgId, user_id: usuario.id, papel, nome, email })
        await admin.from('convites').update({ aceito_em: new Date().toISOString() }).eq('id', convite.id)
        return resp({ ok: true, org_id: orgId, ja_tinha_conta: true })
      }
      await admin.from('convites').delete().eq('id', convite.id)
      if (corpo.acao === 'criar_empresa') await admin.from('organizacoes').delete().eq('id', orgId)
      throw erroInv
    }
    return resp({ ok: true, org_id: orgId })
  } catch (e) {
    const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
    return resp({ erro: traduzir(m) }, 500)
  }
})
