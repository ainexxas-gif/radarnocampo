import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configSupabase, salvarConfigSupabase, supabase } from '../supabase'
import { limparDadosLocais, ouvirSync, sincronizar, contarPendentes, type EstadoSync } from '../sync'
import { Cabecalho, Campo } from '../components/ui'
import { fmtData } from '../util'

export default function Config() {
  const cfg = configSupabase()
  const [url, setUrl] = useState(cfg.url)
  const [key, setKey] = useState(cfg.key)
  const [editandoCfg, setEditandoCfg] = useState(!cfg.url || !cfg.key)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [msg, setMsg] = useState('')
  const [st, setSt] = useState<EstadoSync | null>(null)
  const [, forcar] = useState(0)

  useEffect(() => ouvirSync(setSt), [])
  useEffect(() => {
    const sb = supabase()
    if (!sb) return
    sb.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSessao(s))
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
    const r =
      modo === 'entrar'
        ? await sb.auth.signInWithPassword({ email, password: senha })
        : await sb.auth.signUp({ email, password: senha, options: { data: { nome } } })
    if (r.error) {
      setMsg(traduzir(r.error.message))
      return
    }
    if (modo === 'criar' && !r.data.session) {
      setMsg('Conta criada! Confirme pelo link que chegou no seu e-mail e depois entre aqui.')
      setModo('entrar')
      return
    }
    setMsg('Pronto! Seus dados vão começar a sincronizar.')
    sincronizar()
  }

  async function sair() {
    const n = await contarPendentes()
    if (n > 0 && !confirm(`Há ${n} registro(s) ainda não enviados. Se sair agora eles serão perdidos. Sair mesmo assim?`)) return
    await supabase()?.auth.signOut()
    await limparDadosLocais()
    setMsg('Você saiu. Os dados deste aparelho foram apagados.')
  }

  const sb = supabase()

  return (
    <div className="pagina">
      <Cabecalho titulo="Conta e sincronização" />

      {msg && <p className="aviso">{msg}</p>}

      {!sb || editandoCfg ? (
        <form className="cartao" onSubmit={salvarCfg}>
          <h2>Conectar ao servidor</h2>
          <p className="dica">
            Sem isso o app funciona, mas os dados ficam só neste aparelho. Cole aqui o endereço (Project URL) e a chave pública (anon /
            publishable key) do seu projeto no Supabase.
          </p>
          <Campo rotulo="Project URL" valor={url} onChange={setUrl} placeholder="https://xxxx.supabase.co" obrigatorio />
          <Campo rotulo="Chave pública (anon / publishable)" valor={key} onChange={setKey} obrigatorio />
          <button className="botao" type="submit">
            Salvar conexão
          </button>
        </form>
      ) : sessao ? (
        <div className="cartao">
          <h2>Conectado</h2>
          <p>
            Entrou como <b>{sessao.user.email}</b>
          </p>
          <p className="dica">
            {st?.rodando
              ? 'Sincronizando…'
              : st?.erro
                ? 'Último erro: ' + st.erro
                : st?.ultimoSync
                  ? 'Última sincronização: ' + fmtData(st.ultimoSync)
                  : 'Ainda não sincronizou nesta sessão.'}
          </p>
          <button className="botao" onClick={() => sincronizar()}>
            Sincronizar agora
          </button>
          <button className="botao perigo" onClick={sair}>
            Sair da conta
          </button>
        </div>
      ) : (
        <form className="cartao" onSubmit={autenticar}>
          <div className="tipos">
            <button type="button" className={modo === 'entrar' ? 'ativo' : ''} onClick={() => setModo('entrar')}>
              Entrar
            </button>
            <button type="button" className={modo === 'criar' ? 'ativo' : ''} onClick={() => setModo('criar')}>
              Criar conta
            </button>
          </div>
          {modo === 'criar' && <Campo rotulo="Seu nome" valor={nome} onChange={setNome} obrigatorio />}
          <Campo rotulo="E-mail" valor={email} onChange={setEmail} tipo="email" modo="email" obrigatorio />
          <Campo rotulo="Senha (mín. 6 caracteres)" valor={senha} onChange={setSenha} tipo="password" obrigatorio />
          <button className="botao grande" type="submit">
            {modo === 'entrar' ? 'Entrar' : 'Criar conta'}
          </button>
          <p className="dica">Precisa de internet só para entrar. Depois o app funciona sem sinal.</p>
        </form>
      )}

      {sb && !editandoCfg && !sessao && (
        <button className="botao claro" onClick={() => setEditandoCfg(true)}>
          Alterar conexão com o servidor
        </button>
      )}

      <p className="dica rodape">
        Radar no Campo · versão {__VERSAO__}
        <br />
        Tudo que você cadastra fica salvo no aparelho e é enviado ao servidor quando houver internet.
      </p>
    </div>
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
