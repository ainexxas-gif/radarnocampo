import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../supabase'
import { biometriaAtiva, desbloquear, destravadoNestaAbertura, marcarDestravado } from '../biometria'
import { Radar } from './Icone'
import Config from '../pages/Config'

/** Modo demonstração (página de exemplo): entra sem login, com dados fictícios. */
export const MODO_DEMO = import.meta.env.VITE_DEMO === '1'

/** Sessão do usuário: undefined enquanto carrega. Fica guardada no aparelho e vale sem internet. */
export function useSessao() {
  const [s, setS] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    const sb = supabase()
    if (!sb) return setS(null)
    sb.auth.getSession().then(({ data }) => setS(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, x) => setS(x))
    return () => data.subscription.unsubscribe()
  }, [])
  return s
}

/** Só entra no app quem está logado (e, se ligado, confirmou a digital / Face ID). */
export function Portao({ children }: { children: ReactNode }) {
  const sessao = useSessao()
  const [livre, setLivre] = useState(destravadoNestaAbertura() || !biometriaAtiva())
  const [tentou, setTentou] = useState(false)
  const [senha, setSenha] = useState('')
  const [comSenha, setComSenha] = useState(false)
  const [erroSenha, setErroSenha] = useState('')
  const [demoEntrou, setDemoEntrou] = useState(() => !MODO_DEMO || sessionStorage.getItem('rnc.demo.entrou') === '1')
  useEffect(() => {
    const f = () => setDemoEntrou(true)
    window.addEventListener('demo-entrou', f)
    return () => window.removeEventListener('demo-entrou', f)
  }, [])

  async function porSenha() {
    setErroSenha('')
    if (!navigator.onLine) return setErroSenha('Sem internet: use a digital / Face ID.')
    const { error } = await supabase()!.auth.signInWithPassword({ email: sessao!.user.email!, password: senha })
    if (error) return setErroSenha('Senha incorreta.')
    marcarDestravado()
    setLivre(true)
  }

  async function pedir() {
    const ok = await desbloquear()
    setTentou(true)
    if (ok) {
      marcarDestravado()
      setLivre(true)
    }
  }
  useEffect(() => {
    if (sessao && !livre) pedir()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao])

  if (MODO_DEMO) return demoEntrou ? <>{children}</> : <Config />
  if (sessao === undefined) return <div className="splash"><Radar tam={64} /></div>
  if (!sessao) return <Config />
  if (!livre)
    return (
      <div className="splash">
        <Radar tam={72} />
        <h1>Radar no Campo</h1>
        <p>{sessao.user.email}</p>
        <button className="botao largo" onClick={pedir}>
          Desbloquear com digital / Face ID
        </button>
        {tentou && <p className="aviso erro">Não foi confirmado. Tente de novo.</p>}
        {comSenha ? (
          <div className="pilha" style={{ width: '100%', gap: 8 }}>
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Sua senha" aria-label="Senha" />
            {erroSenha && <p className="aviso erro">{erroSenha}</p>}
            <button className="botao largo branco" onClick={porSenha} disabled={!senha}>
              Entrar com a senha
            </button>
          </div>
        ) : (
          <button className="link-texto" style={{ color: '#fff' }} onClick={() => setComSenha(true)}>
            Usar minha senha
          </button>
        )}
      </div>
    )
  return <>{children}</>
}
