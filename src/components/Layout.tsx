import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { aplicarTema, temaSalvo } from '../tema'
import { Icone } from './Icone'
import { Portao } from './Portao'

export default function Layout() {
  const { pathname } = useLocation()
  const [, setT] = useState(0)
  useEffect(() => {
    aplicarTema(temaSalvo())
    const f = () => setT((n) => n + 1)
    window.addEventListener('tema', f)
    return () => window.removeEventListener('tema', f)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  // Formulários e a tela de entrada escondem a barra de baixo
  const semAbas = /\/(nova|novo|editar|definir-senha|sincronizacao|agendar|agendamento|executar)$/.test(pathname) || pathname.endsWith('/nova')

  return (
    <Portao>
    <div className="app">
      <main style={semAbas ? { paddingBottom: 0 } : undefined}>
        <Outlet />
      </main>
      {!semAbas && (
        <nav className="abas">
          <div className="abas-in">
            <NavLink to="/" end>
              <span>
                <Icone nome="inicio" tam={20} />
              </span>
              Início
            </NavLink>
            <NavLink to="/visitas">
              <span>
                <Icone nome="calendario" tam={20} />
              </span>
              Agenda
            </NavLink>
            <NavLink to="/areas" className={({ isActive }) => (isActive || /^\/(propriedades|talhoes)/.test(pathname) ? 'active' : '')}>
              <span>
                <Icone nome="fazenda" tam={20} />
              </span>
              Áreas
            </NavLink>
            <NavLink to="/clientes">
              <span>
                <Icone nome="clientes" tam={20} />
              </span>
              Clientes
            </NavLink>
            <NavLink to="/agronomica" className={({ isActive }) => (isActive || /^\/(produtos|analises)/.test(pathname) ? 'active' : '')}>
              <span>
                <Icone nome="broto" tam={20} />
              </span>
              Agronômica
            </NavLink>
          </div>
        </nav>
      )}
    </div>
    </Portao>
  )
}
