import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link, useSearchParams } from 'react-router-dom'
import { useAcesso } from '../acesso'
import { ativarBiometria, biometriaAtiva, biometriaDisponivel, desativarBiometria } from '../biometria'
import { configSupabase, salvarConfigSupabase, servidorFixo, supabase } from '../supabase'
import { limparDadosLocais, ouvirSync, sincronizar, contarPendentes, type EstadoSync } from '../sync'
import { Campo, PontoSync } from '../components/ui'
import { setMeta, getMeta } from '../db'
import { aplicarTema, temaSalvo } from '../tema'
import { Icone, Radar } from '../components/Icone'
import { fmtData } from '../util'

export default function Config() {
  const cfg = configSupabase()
  const [url, setUrl] = useState(cfg.url)
  const [key, setKey] = useState(cfg.key)
  const [editandoCfg, setEditandoCfg] = useState(!cfg.url || !cfg.key)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [modo, setModo] = useState<'entrar' | 'esqueci'>('entrar')
  const [qs] = useSearchParams()
  const [msg, setMsg] = useState(qs.get('link') === 'expirado' ? 'Esse link expirou ou já foi usado. Use "Esqueci minha senha" para receber outro.' : '')
  const acesso = useAcesso()
  const [bioPode, setBioPode] = useState(false)
  const [bioOn, setBioOn] = useState(!!biometriaAtiva())
  useEffect(() => {
    biometriaDisponivel().then(setBioPode)
  }, [])
  async function trocarBiometria(email: string, nomeU: string) {
    if (bioOn) {
      desativarBiometria()
      setBioOn(false)
      return
    }
    try {
      await ativarBiometria(email, nomeU)
      setBioOn(true)
      setMsg('Pronto! Na próxima vez que abrir o app, é só usar a digital ou o Face ID.')
    } catch {
      setMsg('Não deu para ativar a biometria neste aparelho.')
    }
  }
  const [st, setSt] = useState<EstadoSync | null>(null)
  const [, forcar] = useState(0)
  const [tema, setTema] = useState(temaSalvo())
  const [nomeLocal, setNomeLocal] = useState('')
  useEffect(() => {
    getMeta<string>('nome_usuario').then((n) => setNomeLocal(n ?? ''))
  }, [])
  const trocarTema = () => {
    const t = tema === 'dark' ? 'light' : 'dark'
    aplicarTema(t)
    setTema(t)
  }

  useEffect(() => ouvirSync(setSt), [])
  useEffect(() => {
    const sb = supabase()
    if (!sb) return
    const guardar = (s: Session | null) => {
      setSessao(s)
      if (s) setMeta('nome_usuario', (s.user.user_metadata?.nome as string) || s.user.email?.split('@')[0] || '')
    }
    sb.auth.getSession().then(({ data }) => guardar(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => guardar(s))
    return () => data.subscription.unsubscribe()
  }, [editandoCfg])

  function salvarCfg(e: FormEvent) {
    e.preventDefault()
    if (!/^https:\/\/.+\.supabase\.co\/?$/.test(url.trim())) {
      setMsg('O endereço deve ser parecido com https://abcdefgh.supabase.co')
      return
    }
    salvarConfigSupabase(url, key)
    setEditandoCfg(false)
    setMsg('Conexão salva. Agora entre ou crie sua conta.')
    forcar((n) => n + 1)
  }

  async function autenticar(e: FormEvent) {
    e.preventDefault()
    const sb = supabase()
    if (!sb) return
    setMsg('Aguarde…')
    if (modo === 'esqueci') {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + window.location.pathname })
      setMsg(error ? traduzir(error.message) : 'Se esse e-mail tiver acesso, chega um link em instantes para criar uma senha nova.')
      if (!error) setModo('entrar')
      return
    }
    const r = await sb.auth.signInWithPassword({ email, password: senha })
    if (r.error) {
      setMsg(traduzir(r.error.message))
      return
    }
    setMsg('Pronto! Seus dados vão começar a sincronizar.')
    sincronizar()
  }

  const [confirmaSair, setConfirmaSair] = useState(0)
  async function sair() {
    const n = await contarPendentes()
    if (n > 0 && !confirmaSair) {
      setConfirmaSair(n)
      return
    }
    setConfirmaSair(0)
    desativarBiometria()
    await supabase()?.auth.signOut()
    await limparDadosLocais()
    setMsg('Você saiu. Os dados deste aparelho foram apagados.')
  }

  const sb = supabase()

  const temaBtn = (
    <button className="linha-acao" onClick={trocarTema} style={{ width: '100%', cursor: 'pointer', border: '1px solid var(--borda)' }}>
      <Icone nome={tema === 'dark' ? 'sol' : 'lua'} tam={20} />
      <span style={{ textAlign: 'left' }}>{tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}</span>
      <Icone nome="seta" tam={18} />
    </button>
  )

  if (sessao) {
    const nomeU = (sessao.user.user_metadata?.nome as string) || sessao.user.email || ''
    return (
      <>
        <header className="ceu redondo" style={{ paddingBottom: 28 }}>
          <div className="miolo">
            <div className="perfil" style={{ marginTop: 0 }}>
              <span className="avatar grande">{nomeU.slice(0, 1).toUpperCase()}</span>
              <div style={{ minWidth: 0 }}>
                <h1>{nomeU}</h1>
                <p>{sessao.user.email}</p>
                <PontoSync />
              </div>
            </div>
          </div>
        </header>
        <div className="miolo pilha" style={{ paddingTop: 16 }}>
          {msg && <p className="aviso">{msg}</p>}
          {acesso?.logado && !acesso.orgId && !acesso.superAdmin && (
            <p className="alerta">Sua conta ainda não está ligada a nenhuma empresa. Peça um convite ao responsável.</p>
          )}
          {acesso?.orgId && !acesso.ativa && <p className="alerta">O acesso da sua empresa está suspenso. Fale com o suporte do Radar no Campo.</p>}
          {acesso?.superAdmin && (
            <Link to="/admin" className="linha-acao destaque">
              <Icone nome="relatorio" tam={20} />
              <span>
                Painel do administrador
                <br />
                <small style={{ color: 'var(--suave)', fontSize: 12.5 }}>Empresas clientes, convites e suspensões</small>
              </span>
              <Icone nome="seta" tam={18} />
            </Link>
          )}
          {acesso?.orgId && (
            <Link to="/equipe" className="linha-acao">
              <Icone nome="clientes" tam={20} />
              <span>
                {acesso.papel === 'admin' ? 'Minha equipe' : 'Equipe'}
                <br />
                <small style={{ color: 'var(--suave)', fontSize: 12.5 }}>{acesso.empresa}{acesso.papel === 'admin' ? ' · convidar técnicos' : ''}</small>
              </span>
              <Icone nome="seta" tam={18} />
            </Link>
          )}
          <button className="linha-acao" onClick={() => sincronizar()} style={{ width: '100%', cursor: 'pointer', border: '1px solid var(--borda)' }}>
            <Icone nome="sync" tam={20} />
            <span style={{ textAlign: 'left' }}>
              Sincronizar agora
              <br />
              <small style={{ color: 'var(--suave)', fontSize: 12.5 }}>
                {st?.rodando ? 'Sincronizando…' : st?.erro ? 'Último erro: ' + st.erro : st?.ultimoSync ? 'Última vez: ' + fmtData(st.ultimoSync) : 'Ainda não sincronizou nesta sessão'}
              </small>
            </span>
            <Icone nome="seta" tam={18} />
          </button>
          {bioPode && (
            <button className={'interruptor linha-acao' + (bioOn ? ' on' : '')} onClick={() => trocarBiometria(sessao.user.email ?? '', nomeU)} aria-pressed={bioOn} style={{ width: '100%', border: '1px solid var(--borda)', padding: '10px 14px' }}>
              <div>
                <b>Entrar com digital / Face ID</b>
                <small>Destrava o app neste celular sem digitar a senha</small>
              </div>
              <i />
            </button>
          )}
          {temaBtn}
          {confirmaSair > 0 && (
            <p className="alerta">
              Há {confirmaSair} {confirmaSair === 1 ? 'registro ainda não enviado' : 'registros ainda não enviados'}. Se sair agora, eles serão perdidos. Toque em sair de novo para confirmar.
            </p>
          )}
          <button className={'botao perigo largo' + (confirmaSair ? ' armado' : '')} onClick={sair} style={{ marginTop: 8 }}>
            <Icone nome="sair" tam={18} /> {confirmaSair ? 'Sair mesmo assim' : 'Sair da conta'}
          </button>
          <p className="dica" style={{ marginTop: 12 }}>
            Radar no Campo · versão {__VERSAO__}
          </p>
        </div>
      </>
    )
  }

  return (
    <section className="palco">
      <div className="palco-in">
        <div>
          <span className="eyebrow">App do consultor agronômico</span>
          <div className="marca-g">
            <Radar tam={60} />
            <h1>Radar no Campo</h1>
          </div>
          <p className="lead">Da porteira ao relatório. Cada visita, cliente e talhão fica no seu bolso, funciona sem sinal e chega organizado no escritório.</p>
          <div className="selos">
            <span>
              <Icone nome="semsinal" tam={15} /> Funciona sem sinal
            </span>
            <span>
              <Icone nome="pin" tam={15} /> Check-in por GPS
            </span>
            <span>
              <Icone nome="whats" tam={15} /> Relatório no WhatsApp
            </span>
          </div>

          {!sb || editandoCfg ? (
            <form className="cartao-login" onSubmit={salvarCfg}>
              <div>
                <b style={{ fontSize: 17 }}>Conectar ao servidor</b>
                <p className="dica" style={{ marginTop: 4 }}>
                  Sem isso o app já funciona, mas os dados ficam só neste aparelho. Cole o Project URL e a chave pública (publishable ou anon) do seu Supabase.
                </p>
              </div>
              {msg && <p className="aviso">{msg}</p>}
              <Campo rotulo="Project URL" valor={url} onChange={setUrl} placeholder="https://xxxx.supabase.co" />
              <Campo rotulo="Chave pública" valor={key} onChange={setKey} placeholder="sb_publishable_…" />
              <button className="botao largo" type="submit" disabled={!url || !key}>
                Salvar conexão
              </button>
              <label className="campo">
                <span>Enquanto isso, como você quer ser chamado?</span>
                <input value={nomeLocal} placeholder="Seu nome" onChange={(e) => setNomeLocal(e.target.value)} onBlur={() => setMeta('nome_usuario', nomeLocal.trim())} />
              </label>
            </form>
          ) : (
            <form className="cartao-login" onSubmit={autenticar}>
              <div>
                <b style={{ fontSize: 19 }}>{modo === 'entrar' ? 'Entrar' : 'Esqueci minha senha'}</b>
                <p className="dica" style={{ marginTop: 4, textAlign: 'left' }}>
                  {modo === 'entrar' ? 'Use o e-mail do convite que você recebeu.' : 'Mandamos um link para você criar uma senha nova.'}
                </p>
              </div>
              {msg && <p className="aviso">{msg}</p>}
              <Campo rotulo="E-mail" valor={email} onChange={setEmail} tipo="email" modo="email" obrigatorio />
              {modo === 'entrar' && <Campo rotulo="Senha" valor={senha} onChange={setSenha} tipo="password" obrigatorio />}
              <button className="botao largo" type="submit">
                {modo === 'entrar' ? 'Entrar' : 'Enviar link'}
              </button>
              <button type="button" className="link-texto" onClick={() => { setModo(modo === 'entrar' ? 'esqueci' : 'entrar'); setMsg('') }}>
                {modo === 'entrar' ? 'Esqueci minha senha' : 'Voltar para entrar'}
              </button>
              <p className="dica">O acesso é liberado por convite. Ainda não tem? Peça ao responsável da sua empresa ou ao Radar no Campo.</p>
              {!servidorFixo && (
                <button type="button" className="botao peq branco" onClick={() => setEditandoCfg(true)} style={{ alignSelf: 'flex-start' }}>
                  Alterar servidor
                </button>
              )}
            </form>
          )}
          <div style={{ maxWidth: 470, marginTop: 12 }}>{temaBtn}</div>
        </div>

        <div className="cena" aria-hidden="true">
          <span className="pino" style={{ top: 30, left: '12%', zIndex: 2 }}>
            <Icone nome="pin" tam={15} /> Rio Verde · GO
          </span>
          <div className="fone">
            <div className="fone-tela">
              <span className="fone-ilha" />
              <div className="fone-ceu">
                <b>Bom dia, {nomeLocal.split(' ')[0] || 'Rafael'}</b>
                <small>● Tudo sincronizado</small>
              </div>
              <div className="fone-corpo">
                <div className="clima" style={{ marginTop: 0, gap: 5 }}>
                  <div className="cx clima-grande" style={{ gap: 0 }}>
                    <small>Rio Verde - GO</small>
                    <div className="temp" style={{ fontSize: 22 }}>
                      <Icone nome="solnuvem" tam={18} />
                      27º
                    </div>
                    <small>Parcialmente nublado</small>
                  </div>
                  <div className="clima-col" style={{ gap: 5 }}>
                    <div className="cx">
                      <small>Temp. máxima</small>
                      <b>31º</b>
                    </div>
                    <div className="cx">
                      <small>Temp. mínima</small>
                      <b>19º</b>
                    </div>
                  </div>
                </div>
                <div className="banner">
                  <div>
                    <b>Cobertura da safra</b>
                    <small>31 de 40 áreas visitadas</small>
                  </div>
                  <span className="anel" style={{ ['--p' as string]: 78 }} data-v="78%" />
                </div>
                <b style={{ fontSize: 12.5, margin: '4px 2px 0' }}>Próximas visitas</b>
                <div className="cv">
                  <div className="cv-titulo">Fazenda Boa Esperança</div>
                  <div className="cv-chips">
                    <span className="chip azul">Visita técnica</span>
                    <span className="chip verde">Hoje</span>
                  </div>
                  <div className="cv-linha" style={{ marginTop: 5 }}>
                    <Icone nome="pin" tam={10} /> GO-174, km 30 · Rio Verde
                  </div>
                </div>
                <div className="cv">
                  <div className="cv-titulo">Agropecuária Serra Azul</div>
                  <div className="cv-chips">
                    <span className="chip verde">Negócio</span>
                    <span className="chip neutro">Amanhã</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="flutua" style={{ top: 70, right: '2%' }}>
            <span className="ok">
              <Icone nome="check" tam={16} />
            </span>
            <div>
              <b>Visita realizada</b>
              <small>Fazenda Boa Esperança · 10:12</small>
            </div>
          </div>
          <div className="flutua" style={{ top: 250, left: '0%', animationDelay: '-2s' }}>
            <span className="anel" style={{ ['--p' as string]: 78 }} data-v="78%" />
            <div>
              <b>Carteira</b>
              <small>áreas visitadas no mês</small>
            </div>
          </div>
          <div className="flutua" style={{ bottom: 70, right: '0%', animationDelay: '-4s', display: 'block' }}>
            <small>Visitas na semana</small>
            <div className="barras">
              {[22, 30, 26, 40, 34, 14, 8].map((h, i) => (
                <i key={i} className={i === 3 ? 'v' : ''} style={{ height: h }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function traduzir(m: string) {
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".'
  if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link enviado antes de entrar.'
  if (/password/i.test(m)) return 'Senha inválida: use pelo menos 6 caracteres.'
  if (/fetch/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet e o endereço do Supabase.'
  return m
}
