import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { contarPendentes, ouvirSync, sincronizar, type EstadoSync } from '../sync'
import { supabase } from '../supabase'
import { aplicarTema, temaSalvo, type Tema } from '../tema'
import { Icone, Radar } from './Icone'

function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true)
    const b = () => setOn(false)
    window.addEventListener('online', a)
    window.addEventListener('offline', b)
    return () => {
      window.removeEventListener('online', a)
      window.removeEventListener('offline', b)
    }
  }, [])
  return on
}

function SeloSync() {
  const online = useOnline()
  const [st, setSt] = useState<EstadoSync>({ rodando: false, ultimoSync: null, erro: null })
  useEffect(() => ouvirSync(setSt), [])
  const pendentes = useLiveQuery(() => contarPendentes(), [], 0)
  const conectado = !!supabase()

  let texto: string
  let cls = 'ok'
  if (!online) {
    texto = pendentes ? `Sem sinal · ${pendentes}` : 'Sem sinal'
    cls = 'off'
  } else if (st.rodando) {
    texto = 'Enviando'
    cls = 'pend girando'
  } else if (st.erro) {
    texto = 'Erro'
    cls = 'erro'
  } else if (!conectado) {
    texto = 'No aparelho'
    cls = 'off'
  } else if (pendentes) {
    texto = `${pendentes} a enviar`
    cls = 'pend'
  } else {
    texto = 'Tudo salvo'
  }
  return (
    <button className={'selo-sync ' + cls} onClick={() => sincronizar()} title={st.erro ?? 'Toque para sincronizar agora'}>
      <i /> {texto}
    </button>
  )
}

export default function Layout() {
  const [tema, setTema] = useState<Tema>(temaSalvo())
  const { pathname } = useLocation()
  useEffect(() => {
    aplicarTema(tema)
  }, [tema])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app">
      <header className="topo">
        <div className="topo-in">
          <Link to="/" className="marca">
            <Radar tam={34} />
            <span className="marca-txt">
              <small>App do consultor</small>
              <b>Radar no Campo</b>
            </span>
          </Link>
          <SeloSync />
          <button className="btn-ico" onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')} aria-label={tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}>
            <Icone nome={tema === 'dark' ? 'sol' : 'lua'} tam={18} />
          </button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <nav className="abas">
        <div className="abas-in">
          <NavLink to="/" end>
            <Icone nome="inicio" tam={22} />
            Início
          </NavLink>
          <NavLink to="/clientes">
            <Icone nome="clientes" tam={22} />
            Clientes
          </NavLink>
          <NavLink to="/visitas/nova" className="fab" aria-label="Nova visita">
            <span>
              <Icone nome="mais" tam={26} />
            </span>
            Nova visita
          </NavLink>
          <NavLink to="/visitas" end>
            <Icone nome="visitas" tam={22} />
            Visitas
          </NavLink>
          <NavLink to="/config">
            <Icone nome="conta" tam={22} />
            Conta
          </NavLink>
        </div>
      </nav>
    </div>
  )
}
