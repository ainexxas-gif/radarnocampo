import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase'
import { chamarConvite, PAPEIS, useAcesso } from '../acesso'
import { Avatar, BotaoConfirmar, LinkVoltar, Campo, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'

type Membro = { user_id: string; nome: string | null; email: string | null; papel: string }
type Convite = { id: string; email: string; nome: string | null; papel: string; created_at: string }

/** Admin da empresa convida e remove os técnicos da equipe. */
export default function Equipe() {
  const acesso = useAcesso()
  const [membros, setMembros] = useState<Membro[]>([])
  const [convites, setConvites] = useState<Convite[]>([])
  const [limite, setLimite] = useState(1)
  const [eu, setEu] = useState('')
  const [f, setF] = useState({ nome: '', email: '', papel: 'tecnico' })
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const org = acesso?.orgId
  const carregar = useCallback(async () => {
    const sb = supabase()
    if (!sb || !org) return
    const { data: s } = await sb.auth.getSession()
    setEu(s.session?.user.id ?? '')
    const [m, c, o] = await Promise.all([
      sb.from('membros').select('user_id, nome, email, papel').eq('org_id', org).order('created_at'),
      sb.from('convites').select('id, email, nome, papel, created_at').eq('org_id', org).is('aceito_em', null),
      sb.from('organizacoes').select('limite_usuarios').eq('id', org).single(),
    ])
    setMembros((m.data as Membro[]) ?? [])
    setConvites((c.data as Convite[]) ?? [])
    setLimite(o.data?.limite_usuarios ?? 1)
  }, [org])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function convidar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setMsg(null)
    const r = await chamarConvite({ acao: 'convidar', org_id: org, ...f })
    setEnviando(false)
    if (r.erro) return setMsg({ ok: false, t: r.erro })
    setMsg({ ok: true, t: r.ja_tinha_conta ? `${f.email} já tinha conta e entrou na equipe.` : `Convite enviado para ${f.email}.` })
    setF({ nome: '', email: '', papel: 'tecnico' })
    carregar()
  }

  if (!acesso) return null
  const admin = acesso.papel === 'admin' || acesso.superAdmin
  const usados = membros.length + convites.length
  const cheio = usados >= limite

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
            {usados} de {limite} {limite === 1 ? 'usuário' : 'usuários'} do plano
          </small>
          <h1 className="gigante">Equipe</h1>
          <p>{acesso.empresa}</p>
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        {admin && (
          <form className="bloco" onSubmit={convidar}>
            <span className="bloco-titulo">
              <b>Convidar para a equipe</b>
              <small>A pessoa recebe um e-mail para criar a senha</small>
            </span>
            <div className="linha">
              <Campo rotulo="Nome" valor={f.nome} onChange={(v) => setF((s) => ({ ...s, nome: v }))} />
              <Campo rotulo="E-mail" valor={f.email} onChange={(v) => setF((s) => ({ ...s, email: v }))} tipo="email" modo="email" obrigatorio />
            </div>
            <div className="pilulas">
              {['tecnico', 'gestor', 'admin'].map((p) => (
                <button type="button" key={p} className={f.papel === p ? 'on' : ''} onClick={() => setF((s) => ({ ...s, papel: p }))}>
                  {PAPEIS[p]}
                </button>
              ))}
            </div>
            {msg && <p className={'aviso' + (msg.ok ? '' : ' erro')}>{msg.t}</p>}
            {cheio && <p className="alerta">O plano já está completo. Para mais usuários, fale com o suporte do Radar no Campo.</p>}
            <button className="botao largo" type="submit" disabled={enviando || cheio || !f.email.trim()}>
              {enviando ? 'Enviando…' : 'Enviar convite'}
            </button>
          </form>
        )}

        <div className="secao">
          <div>
            <h2>Pessoas</h2>
          </div>
        </div>
        {membros.length === 0 && <Vazio>Ninguém ainda.</Vazio>}
        <ul className="lista">
          {membros.map((m) => (
            <li key={m.user_id}>
              <div className="cl">
                <Avatar nome={m.nome || m.email || '?'} />
                <div>
                  <b>
                    {m.nome || m.email}
                    {m.user_id === eu && ' (você)'}
                  </b>
                  <small>
                    {PAPEIS[m.papel] ?? m.papel} · {m.email}
                  </small>
                </div>
              </div>
              {admin && m.user_id !== eu && (
                <BotaoConfirmar
                  className="peq"
                  rotulo="Remover da equipe"
                  confirmar="Remover"
                  texto="A pessoa perde o acesso aos dados da empresa. Para voltar, precisa de um novo convite."
                  onConfirmar={async () => {
                    await supabase()!.from('membros').delete().eq('org_id', org!).eq('user_id', m.user_id)
                    carregar()
                  }}
                />
              )}
            </li>
          ))}
        </ul>
        {convites.length > 0 && (
          <>
            <div className="secao">
              <div>
                <h2>Convites pendentes</h2>
                <small>Ainda não criaram a senha</small>
              </div>
            </div>
            {convites.map((c) => (
              <div key={c.id} className="linha-acao">
                <Icone nome="relogio" tam={20} />
                <span>
                  {c.nome || c.email}
                  <br />
                  <small style={{ color: 'var(--suave)' }}>
                    {PAPEIS[c.papel]} · {c.email}
                  </small>
                </span>
                {admin && (
                  <button
                    className="botao peq claro"
                    onClick={async () => {
                      await supabase()!.from('convites').delete().eq('id', c.id)
                      carregar()
                    }}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </>
  )
}
