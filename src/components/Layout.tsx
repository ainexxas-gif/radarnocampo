import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { aplicarTema, temaSalvo } from '../tema'
import { Icone, Radar } from './Icone'
import { Portao } from './Portao'
import { Avisos, BannerAtualizacao } from './ui'
import { registrarTela } from '../navegacao'

export default function Layout() {
  const { pathname, search } = useLocation()
  registrarTela(pathname + search)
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
  const [recolhido, setRecolhido] = useState(() => {
    try {
      return localStorage.getItem('rnc.menu') === '0'
    } catch {
      return false
    }
  })
  const alternarMenu = () => {
    setRecolhido((r) => {
      try {
        localStorage.setItem('rnc.menu', r ? '1' : '0')
      } catch {
        /* sem armazenamento */
      }
      return !r
    })
  }
  const semAbas = /\/(nova|novo|editar|definir-senha|sincronizacao|agendar|agendamento|executar)$/.test(pathname) || pathname.endsWith('/nova')

  const itens = (
    <>
      <NavLink to="/" end title="Início">
        <span>
          <Icone nome="inicio" tam={20} />
        </span>
        <em>Início</em>
      </NavLink>
      <NavLink to="/visitas" title="Agenda">
        <span>
          <Icone nome="calendario" tam={20} />
        </span>
        <em>Agenda</em>
      </NavLink>
      <NavLink to="/areas" title="Áreas" className={({ isActive }) => (isActive || /^\/(propriedades|talhoes)/.test(pathname) ? 'active' : '')}>
        <span>
          <Icone nome="fazenda" tam={20} />
        </span>
        <em>Áreas</em>
      </NavLink>
      <NavLink to="/clientes" title="Clientes">
        <span>
          <Icone nome="clientes" tam={20} />
        </span>
        <em>Clientes</em>
      </NavLink>
      <NavLink to="/agronomica" title="Agronômica" className={({ isActive }) => (isActive || /^\/(produtos|analises)/.test(pathname) ? 'active' : '')}>
        <span>
          <Icone nome="broto" tam={20} />
        </span>
        <em>Agronômica</em>
      </NavLink>
    </>
  )

  return (
    <Portao>
    <div className={'app' + (recolhido ? ' menu-recolhido' : '')}>
      <aside className="lateral" aria-label="Menu">
        <div className="lateral-marca">
          <Radar tam={34} />
          <div>
            <b>Radar no Campo</b>
            <small>Consultoria agronômica</small>
          </div>
        </div>
        <nav className="lateral-nav">{itens}</nav>
        <div className="lateral-pe">
          <NavLink to="/config" title="Minha conta" className={({ isActive }) => (isActive || /^\/(equipe|admin|sincronizacao)/.test(pathname) ? 'active' : '')}>
            <span>
              <Icone nome="conta" tam={20} />
            </span>
            <em>Minha conta</em>
          </NavLink>
          <button type="button" className="lateral-recolher" onClick={alternarMenu} title={recolhido ? 'Abrir menu' : 'Recolher menu'} aria-label={recolhido ? 'Abrir menu' : 'Recolher menu'}>
            <span>
              <Icone nome="voltar" tam={20} />
            </span>
            <em>Recolher menu</em>
          </button>
        </div>
      </aside>
      <main className={semAbas ? 'sem-abas' : undefined}>
        <Outlet />
      </main>
      <Avisos />
      <BannerAtualizacao />
      {!semAbas && (
        <nav className="abas">
          <div className="abas-in">{itens}</div>
        </nav>
      )}
    </div>
    </Portao>
  )
}
