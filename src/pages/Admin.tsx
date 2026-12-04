import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { chamarConvite, useAcesso } from '../acesso'
import { BotaoConfirmar, LinkVoltar, Campo, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'

type Empresa = { id: string; nome: string; plano: string; limite_usuarios: number; ativo: boolean; created_at: string; membros: { email: string | null; papel: string }[] }

/** Painel do dono do Radar no Campo: empresas clientes, convites e suspensão. */
export default function Admin() {
  const acesso = useAcesso()
  const [lista, setLista] = useState<Empresa[] | null>(null)
  const [pend, setPend] = useState<Record<string, string[]>>({})
  const [f, setF] = useState({ empresa: '', nome: '', email: '', plano: 'consultor', limite: '1' })
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  const carregar = useCallback(async () => {
    const sb = supabase()
    if (!sb) return
    const { data } = await sb.from('organizacoes').select('id, nome, plano, limite_usuarios, ativo, created_at, membros(email, papel)').order('created_at', { ascending: false })
    setLista((data as Empresa[]) ?? [])
    const { data: cv } = await sb.from('convites').select('org_id, email').is('aceito_em', null)
    const m: Record<string, string[]> = {}
    ;(cv ?? []).forEach((c: { org_id: string; email: string }) => (m[c.org_id] ??= []).push(c.email))
    setPend(m)
  }, [])
  useEffect(() => {
    if (acesso?.superAdmin) carregar()
  }, [acesso?.superAdmin, carregar])

  async function criar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setMsg(null)
    const r = await chamarConvite({ acao: 'criar_empresa', empresa: f.empresa, nome: f.nome, email: f.email, plano: f.plano, limite_usuarios: Number(f.limite) || 1 })
    setEnviando(false)
    if (r.erro) return setMsg({ ok: false, t: r.erro })
    setMsg({ ok: true, t: r.ja_tinha_conta ? `${f.email} já tinha conta e foi ligado à empresa ${f.empresa}.` : `Convite enviado para ${f.email}. Ele recebe um e-mail para criar a senha.` })
    setF({ empresa: '', nome: '', email: '', plano: 'consultor', limite: '1' })
    carregar()
  }

  async function mudarSituacao(id: string, ativo: boolean) {
    await supabase()!.from('organizacoes').update({ ativo }).eq('id', id)
    carregar()
  }

  if (!acesso) return null
  if (!acesso.superAdmin)
    return (
      <div className="miolo form">
        <Vazio>Esta área é só do administrador do Radar no Campo.</Vazio>
      </div>
    )

  const ativas = lista?.filter((e) => e.ativo).length ?? 0
  return (
    <>
      <header className="ceu redondo">
        <div className="miolo">
          <div className="mes-linha">
            <LinkVoltar para="/config" className="btn-redondo">
              <Icone nome="voltar" tam={20} />
            </LinkVoltar>
            <div />
          </div>
          <small className="mini num" style={{ marginTop: 10 }}>
            {lista ? `${ativas} ativas · ${(lista.length - ativas)} suspensas` : 'Carregando…'}
          </small>
          <h1 className="gigante">Clientes do Radar</h1>
          <p>Crie a empresa de quem comprou e o responsável recebe o convite por e-mail.</p>
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        <form className="bloco" onSubmit={criar}>
          <span className="bloco-titulo">
            <b>Nova empresa cliente</b>
            <small>Consultor autônomo ou revenda com equipe</small>
          </span>
          <Campo rotulo="Nome da empresa ou do consultor" valor={f.empresa} onChange={set('empresa')} obrigatorio placeholder="Ex.: Agro Cerrado Consultoria" />
          <div className="linha">
            <Campo rotulo="Nome do responsável" valor={f.nome} onChange={set('nome')} />
            <Campo rotulo="E-mail do responsável" valor={f.email} onChange={set('email')} tipo="email" modo="email" obrigatorio />
          </div>
          <span className="rotulo-solto">Plano</span>
          <div className="pilulas">
            {[
              ['consultor', 'Consultor'],
              ['revenda', 'Revenda / equipe'],
            ].map(([v, r]) => (
              <button type="button" key={v} className={f.plano === v ? 'on' : ''} onClick={() => setF((s) => ({ ...s, plano: v, limite: v === 'consultor' ? '1' : s.limite === '1' ? '5' : s.limite }))}>
                {r}
              </button>
            ))}
          </div>
          <Campo rotulo="Quantos usuários o plano permite" valor={f.limite} onChange={set('limite')} modo="numeric" />
          {msg && <p className={'aviso' + (msg.ok ? '' : ' erro')}>{msg.t}</p>}
          <button className="botao largo" type="submit" disabled={enviando || !f.empresa.trim() || !f.email.trim()}>
            <Icone nome="mais" tam={18} /> {enviando ? 'Enviando convite…' : 'Criar empresa e enviar convite'}
          </button>
        </form>

        <div className="secao">
          <div>
            <h2>Empresas</h2>
            <small>{lista?.length ?? 0} no total</small>
          </div>
        </div>
        {lista && lista.length === 0 && <Vazio>Nenhuma empresa ainda.</Vazio>}
        {lista?.map((e) => (
          <div key={e.id} className="cv" style={{ cursor: 'default' }}>
            <div className="cv-titulo">
              <Icone nome="fazenda" tam={18} />
              <span>{e.nome}</span>
              <span className={'chip ' + (e.ativo ? 'verde' : 'vermelho')} style={{ flex: 'none' }}>
                {e.ativo ? 'Ativa' : 'Suspensa'}
              </span>
            </div>
            <div className="cv-chips">
              <span className="chip tipo">{e.plano === 'revenda' ? 'Revenda' : e.plano === 'interno' ? 'Interno' : 'Consultor'}</span>
              <span className="chip azul-claro num">
                {e.membros.length}/{e.limite_usuarios} usuários
              </span>
              {(pend[e.id]?.length ?? 0) > 0 && <span className="chip ambar">{pend[e.id].length} convite pendente</span>}
            </div>
            <div className="cv-linha" style={{ marginTop: 6 }}>
              <Icone nome="conta" tam={14} />
              <span>{[...e.membros.map((m) => m.email), ...(pend[e.id] ?? []).map((x) => `${x} (pendente)`)].filter(Boolean).join(', ') || 'Sem usuários'}</span>
            </div>
            {e.plano !== 'interno' && (
              <div style={{ marginTop: 10 }}>
                {e.ativo ? (
                  <BotaoConfirmar rotulo="Suspender acesso" confirmar="Suspender" texto="A empresa deixa de entrar no app até você reativar." onConfirmar={() => mudarSituacao(e.id, false)} />
                ) : (
                  <button className="botao largo claro" onClick={() => mudarSituacao(e.id, true)}>
                    Reativar acesso
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
