import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link, useSearchParams } from 'react-router-dom'
import { useAcesso } from '../acesso'
import { ativarBiometria, biometriaAtiva, biometriaDisponivel, desativarBiometria } from '../biometria'
import { configSupabase, salvarConfigSupabase, servidorFixo, supabase } from '../supabase'
import { limparDadosLocais, ouvirSync, sincronizar, contarPendentes, type EstadoSync } from '../sync'
import { Campo, Dialogo, PontoSync } from '../components/ui'
import { setMeta } from '../db'
import { aplicarTema, temaSalvo } from '../tema'
import { Icone, Radar } from '../components/Icone'
import { FundoLavoura } from '../components/FundoLavoura'
import { fmtData } from '../util'

export default function Config() {
  const cfg = configSupabase()
  const [url, setUrl] = useState(cfg.url)
  const [key, setKey] = useState(cfg.key)
  const [editandoCfg, setEditandoCfg] = useState(!cfg.url || !cfg.key)
  const [sessao, setSessao] = useState<Session | null>(null)
  const demo = import.meta.env.VITE_DEMO === '1'
  const [email, setEmail] = useState(demo ? 'demo@radarnocampo.com.br' : '')
  const [senha, setSenha] = useState(demo ? 'demonstracao' : '')
  const [verSenha, setVerSenha] = useState(false)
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
  const [editPerfil, setEditPerfil] = useState(false)
  const [nomeEd, setNomeEd] = useState('')
  const [emailEd, setEmailEd] = useState('')
  const [salvandoPerfil, setSalvandoPerfil] = useState(false)
  async function salvarPerfil(e: FormEvent) {
    e.preventDefault()
    const sbp = supabase()
    if (!sbp || !sessao) return
    const n = nomeEd.trim().replace(/\s+/g, ' ')
    const em = emailEd.trim().toLowerCase()
    if (n.length < 2) return setMsg('Escreva seu nome.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return setMsg('Confira o e-mail.')
    if (!navigator.onLine && !demo) return setMsg('Para mudar nome ou e-mail, conecte-se à internet.')
    setSalvandoPerfil(true)
    setMsg('')
    const mudouEmail = em !== (sessao.user.email ?? '').toLowerCase()
    const { data, error } = await sbp.auth.updateUser(mudouEmail ? { email: em, data: { nome: n } } : { data: { nome: n } })
    setSalvandoPerfil(false)
    if (error) {
      setMsg(/already|registered|exists/i.test(error.message) ? 'Esse e-mail já é usado por outra conta.' : /rate|seconds/i.test(error.message) ? 'Muitas tentativas. Espere um minuto e tente de novo.' : 'Não foi possível salvar: ' + error.message)
      return
    }
    await setMeta('nome_usuario', n)
    if (data.user) setSessao((s) => (s ? { ...s, user: data.user! } : s))
    setEditPerfil(false)
    setMsg(mudouEmail ? `Nome salvo. Para trocar o e-mail, abra o link de confirmação que enviamos para ${em} (e, se pedir, também para o e-mail atual). Até confirmar, você continua entrando com o e-mail antigo.` : 'Nome salvo.')
  }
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
    if (demo) {
      // demonstração: qualquer e-mail entra, sem servidor
      sessionStorage.setItem('rnc.demo.entrou', '1')
      window.dispatchEvent(new Event('demo-entrou'))
      return
    }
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

  // Sair fica bloqueado enquanto houver registro não enviado: sair apaga os dados do aparelho.
  const [pendSair, setPendSair] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [sairAberto, setSairAberto] = useState(false)
  async function pedirSair() {
    const n = await contarPendentes()
    setPendSair(n)
    if (n === 0) setSairAberto(true)
  }
  async function enviarAgora() {
    setEnviando(true)
    try {
      await sincronizar()
    } finally {
      setEnviando(false)
      setPendSair(await contarPendentes())
    }
  }
  async function sair() {
    setSairAberto(false)
    if ((await contarPendentes()) > 0) return pedirSair()
    desativarBiometria()
    await supabase()?.auth.signOut()
    await limparDadosLocais()
    setMsg('Você saiu. Os dados deste aparelho foram apagados.')
  }

  const sb = supabase()


  if (sessao) {
    const nomeU = (sessao.user.user_metadata?.nome as string) || sessao.user.email || ''
    return (
      <>
        <header className="ceu redondo" style={{ paddingBottom: 28 }}>
          <div className="miolo">
            <Link to="/" className="btn-redondo" aria-label="Voltar ao início" style={{ marginBottom: 10 }}>
              <Icone nome="voltar" tam={20} />
            </Link>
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
          {editPerfil ? (
            <form className="perfil-form pilha" onSubmit={salvarPerfil}>
              <b>Meus dados</b>
              <Campo rotulo="Seu nome" valor={nomeEd} onChange={setNomeEd} placeholder="Nome e sobrenome" />
              <Campo rotulo="E-mail de acesso" tipo="email" valor={emailEd} onChange={setEmailEd} />
              <small style={{ color: 'var(--suave)' }}>A saudação do Início usa o primeiro nome. Se trocar o e-mail, você recebe um link para confirmar antes de valer.</small>
              <div className="linha">
                <button type="button" className="botao claro" onClick={() => setEditPerfil(false)}>Cancelar</button>
                <button className="botao" disabled={salvandoPerfil}>{salvandoPerfil ? 'Salvando…' : 'Salvar'}</button>
              </div>
            </form>
          ) : (
            <button className="linha-acao" onClick={() => { setNomeEd((sessao.user.user_metadata?.nome as string) || ''); setEmailEd(sessao.user.email ?? ''); setEditPerfil(true); setMsg('') }} style={{ width: '100%', cursor: 'pointer', border: '1px solid var(--borda)' }}>
              <Icone nome="editar" tam={20} />
              <span style={{ textAlign: 'left' }}>
                Meus dados
                <br />
                <small style={{ color: 'var(--suave)', fontSize: 12.5 }}>{(sessao.user.user_metadata?.nome as string) ? 'Mudar nome ou e-mail' : 'Coloque seu nome para a saudação do Início'}</small>
              </span>
              <Icone nome="seta" tam={18} />
            </button>
          )}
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
          {pendSair > 0 && (
            <div className="alerta">
              <b>
                {pendSair} {pendSair === 1 ? 'registro ainda não foi enviado' : 'registros ainda não foram enviados'}
              </b>
              <p>Para não perder nada, envie antes de sair. Precisa de internet.</p>
              <button type="button" className="botao peq" onClick={enviarAgora} disabled={enviando} style={{ marginTop: 8 }}>
                <Icone nome="sync" tam={16} /> {enviando ? 'Enviando…' : 'Enviar agora'}
              </button>
            </div>
          )}
          <button className="botao perigo largo" onClick={pedirSair} disabled={pendSair > 0} style={{ marginTop: 8 }}>
            <Icone nome="sair" tam={18} /> Sair da conta
          </button>
          <Dialogo
            aberto={sairAberto}
            titulo="Sair da conta?"
            texto="Os dados deste aparelho serão apagados. Tudo já está salvo na nuvem e volta quando você entrar de novo."
            confirmar="Sair"
            perigo
            onFechar={() => setSairAberto(false)}
            onConfirmar={sair}
          />
          <p className="dica" style={{ marginTop: 12 }}>
            Radar no Campo · versão {__VERSAO__}
          </p>
        </div>
      </>
    )
  }

  return (
    <section className="entrada">
      <FundoLavoura />
      <div className="entrada-veu" />
      <div className="entrada-radar longe" aria-hidden="true">
        <i />
      </div>
      <button type="button" className="entrada-tema" onClick={trocarTema} aria-label={tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} title={tema === 'dark' ? 'Tema claro' : 'Tema escuro'}>
        <Icone nome={tema === 'dark' ? 'sol' : 'lua'} tam={20} />
      </button>

      <div className="entrada-in">
        <div className="entrada-col">
          <div className="entrada-marca">
            <span className="entrada-logo">
              <span className="entrada-radar perto" aria-hidden="true">
                <i />
              </span>
              <Radar tam={64} />
            </span>
            <div>
              <span className="eyebrow">App do consultor agronômico</span>
              <h1>Radar no Campo</h1>
            </div>
          </div>

          {!sb || editandoCfg ? (
            <form className="entrada-form" onSubmit={salvarCfg}>
              <b className="entrada-tit">Conectar ao servidor</b>
              {msg && <p className="aviso">{msg}</p>}
              <Campo rotulo="Project URL" valor={url} onChange={setUrl} placeholder="https://xxxx.supabase.co" />
              <Campo rotulo="Chave pública" valor={key} onChange={setKey} placeholder="sb_publishable_…" />
              <button className="botao largo" type="submit" disabled={!url || !key}>
                Salvar conexão
              </button>
            </form>
          ) : (
            <form className="entrada-form" onSubmit={autenticar}>
              <b className="entrada-tit">{modo === 'entrar' ? 'Entrar' : 'Esqueci minha senha'}</b>
              {modo === 'esqueci' && <p className="entrada-sub">Digite seu e-mail. Mandamos um link para criar uma senha nova.</p>}
              {msg && <p className={'aviso' + (/incorret|inválid|Sem conexão|expirou/i.test(msg) ? ' erro' : '')}>{msg}</p>}
              <label className="entrada-campo">
                <Icone nome="email" tam={20} />
                <input type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" aria-label="E-mail" required />
              </label>
              {modo === 'entrar' && (
                <label className="entrada-campo">
                  <Icone nome="cadeado" tam={20} />
                  <input type={verSenha ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" aria-label="Senha" required />
                  <button type="button" className="entrada-olho" onClick={() => setVerSenha(!verSenha)} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'}>
                    <Icone nome={verSenha ? 'olhofechado' : 'olho'} tam={20} />
                  </button>
                </label>
              )}
              <button className="botao largo sinal entrada-btn" type="submit">
                {modo === 'entrar' ? 'Entrar' : 'Enviar link'}
              </button>
              <button
                type="button"
                className="entrada-link"
                onClick={() => {
                  setModo(modo === 'entrar' ? 'esqueci' : 'entrar')
                  setMsg('')
                }}
              >
                {modo === 'entrar' ? 'Esqueci minha senha' : 'Voltar para entrar'}
              </button>
              {!servidorFixo && (
                <button type="button" className="entrada-link" onClick={() => setEditandoCfg(true)}>
                  Alterar servidor
                </button>
              )}
            </form>
          )}
        </div>

        <div className="entrada-cena" aria-hidden="true">
          <div className="fone3d">
            <div className="fone">
              <div className="fone-tela">
                <span className="fone-ilha" />
                <div className="fone-ceu">
                  <b>Bom dia, Rafael</b>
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
                      <span className="chip tipo">Visita técnica</span>
                      <span className="chip verde">Hoje</span>
                    </div>
                    <div className="cv-linha" style={{ marginTop: 5 }}>
                      <Icone nome="pin" tam={10} /> GO-174, km 30 · Rio Verde
                    </div>
                  </div>
                  <div className="cv">
                    <div className="cv-titulo">Agropecuária Serra Azul</div>
                    <div className="cv-chips">
                      <span className="chip tipo">Negócio</span>
                      <span className="chip neutro">Amanhã</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="flutua" style={{ top: '16%', right: '0%' }}>
            <span className="ok">
              <Icone nome="check" tam={16} />
            </span>
            <div>
              <b>Visita realizada</b>
              <small>Check-out 10:12 · Rio Verde</small>
            </div>
          </div>
          <div className="flutua" style={{ bottom: '14%', left: '2%', animationDelay: '-3s' }}>
            <span className="anel" style={{ ['--p' as string]: 78 }} data-v="78%" />
            <div>
              <b>Cobertura da safra</b>
              <small>áreas visitadas</small>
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
