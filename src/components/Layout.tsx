import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { contarPendentes, ouvirSync, sincronizar, type EstadoSync } from '../sync'
import { db } from '../db'
import { supabase } from '../supabase'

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

export function SeloSync() {
  const online = useOnline()
  const [st, setSt] = useState<EstadoSync>({ rodando: false, ultimoSync: null, erro: null })
  useEffect(() => ouvirSync(setSt), [])
  const pendentes = useLiveQuery(() => contarPendentes(), [], 0)
  void useLiveQuery(() => db.meta.count())
  const conectado = !!supabase()

  let texto: string
  let cls = 'ok'
  if (!online) {
    texto = pendentes ? `Sem sinal · ${pendentes} a enviar` : 'Sem sinal'
    cls = 'off'
  } else if (st.rodando) {
    texto = 'Sincronizando…'
  } else if (st.erro) {
    texto = 'Erro ao sincronizar'
    cls = 'erro'
  } else if (!conectado) {
    texto = pendentes ? `Só no aparelho · ${pendentes}` : 'Só no aparelho'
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
  return (
    <div className="app">
      <header className="topo">
        <span className="marca">
          <span className="logo">📡</span> Radar no Campo
        </span>
        <SeloSync />
      </header>
      <main>
        <Outlet />
      </main>
      <nav className="abas">
        <NavLink to="/" end>
          <span>🏠</span>Início
        </NavLink>
        <NavLink to="/clientes">
          <span>👨‍🌾</span>Clientes
        </NavLink>
        <NavLink to="/visitas">
          <span>📋</span>Visitas
        </NavLink>
        <NavLink to="/config">
          <span>⚙️</span>Conta
        </NavLink>
      </nav>
    </div>
  )
}
