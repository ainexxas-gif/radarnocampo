import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { sincronizar } from '../sync'
import { Campo, TopoBranco } from '../components/ui'

/** Tela aberta pelo link do convite ou do "esqueci minha senha". */
export default function DefinirSenha() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)
  useEffect(() => {
    supabase()
      ?.auth.getSession()
      .then(({ data }) => setEmail(data.session?.user.email ?? ''))
  }, [])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (s1.length < 6) return setMsg('A senha precisa de pelo menos 6 caracteres.')
    if (s1 !== s2) return setMsg('As duas senhas não são iguais.')
    setSalvando(true)
    const { error } = await supabase()!.auth.updateUser({ password: s1 })
    setSalvando(false)
    if (error) return setMsg('Não deu certo: ' + error.message)
    sincronizar()
    nav('/', { replace: true })
  }

  if (!email)
    return (
      <div className="tela">
        <TopoBranco titulo="Definir senha" voltar="/config" />
        <div className="miolo form pilha">
          <p className="alerta">O link expirou ou já foi usado. Peça um novo convite ou use "Esqueci minha senha" na tela de entrada.</p>
        </div>
      </div>
    )

  return (
    <form className="tela" onSubmit={salvar}>
      <TopoBranco titulo="Crie sua senha" sub={email} voltar="/" />
      <div className="miolo form pilha">
        <p className="dica" style={{ textAlign: 'left' }}>
          É com esse e-mail e essa senha que você vai entrar no Radar no Campo em qualquer aparelho.
        </p>
        {msg && <p className="aviso erro">{msg}</p>}
        <div className="bloco">
          <Campo rotulo="Nova senha" valor={s1} onChange={setS1} tipo="password" obrigatorio dica="Mínimo de 6 caracteres." />
          <Campo rotulo="Repita a senha" valor={s2} onChange={setS2} tipo="password" obrigatorio />
        </div>
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button className="botao largo" type="submit" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar senha e entrar'}
          </button>
        </div>
      </div>
    </form>
  )
}
