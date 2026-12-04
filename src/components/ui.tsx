import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { TIPOS_VISITA, UFS } from '../util'
import type { TipoVisita } from '../db'
import { Icone } from './Icone'

export function Campo(props: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
  tipo?: string
  placeholder?: string
  obrigatorio?: boolean
  modo?: 'decimal' | 'numeric' | 'tel' | 'email' | 'text'
  dica?: string
}) {
  return (
    <label className="campo">
      <span>{props.rotulo}</span>
      <input
        type={props.tipo ?? 'text'}
        value={props.valor}
        placeholder={props.placeholder}
        inputMode={props.modo}
        required={props.obrigatorio}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.obrigatorio && <em>Obrigatório</em>}
      {props.dica && <em>{props.dica}</em>}
    </label>
  )
}

export function Texto(props: { rotulo: string; valor: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="campo">
      <span>{props.rotulo}</span>
      <textarea rows={4} value={props.valor} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  )
}

export function Escolha(props: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
  opcoes: { valor: string; rotulo: string }[]
  vazio?: string
  obrigatorio?: boolean
  className?: string
}) {
  return (
    <label className={'campo ' + (props.className ?? '')}>
      <span>{props.rotulo}</span>
      <select value={props.valor} onChange={(e) => props.onChange(e.target.value)} required={props.obrigatorio}>
        {props.vazio !== undefined && <option value="">{props.vazio}</option>}
        {props.opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
      {props.obrigatorio && <em>Obrigatório</em>}
    </label>
  )
}

export function EscolhaUF(props: { valor: string; onChange: (v: string) => void }) {
  return (
    <Escolha rotulo="UF" className="uf" valor={props.valor} onChange={props.onChange} vazio="—" opcoes={UFS.map((u) => ({ valor: u, rotulo: u }))} />
  )
}

export function Cabecalho(props: { titulo: string; voltar?: string; acao?: ReactNode }) {
  return (
    <div className="cabecalho">
      {props.voltar && (
        <Link to={props.voltar} className="voltar" aria-label="Voltar">
          <Icone nome="voltar" tam={24} />
        </Link>
      )}
      <h1>{props.titulo}</h1>
      {props.acao}
    </div>
  )
}

export function Grupo({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <section className="grupo">
      {titulo && <h3>{titulo}</h3>}
      {children}
    </section>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="vazio">{children}</p>
}

export function Info({ rotulo, valor, largo }: { rotulo: string; valor: ReactNode; largo?: boolean }) {
  if (valor === null || valor === undefined || valor === '' || valor === false) return null
  return (
    <div className={'info' + (largo ? ' largo' : '')}>
      <span>{rotulo}</span>
      <div>{valor}</div>
    </div>
  )
}

export function Pendente({ sync }: { sync: 0 | 1 }) {
  return sync === 1 ? (
    <span className="chip pendente" title="Ainda não enviado ao servidor">
      não enviado
    </span>
  ) : null
}

export function ChipTipo({ tipo }: { tipo: TipoVisita }) {
  return <span className={'chip ' + tipo}>{tipo === 'tecnica' ? 'Visita técnica' : TIPOS_VISITA[tipo]}</span>
}

export function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/).filter((x) => !/^(da|de|do|das|dos|e)$/i.test(x))
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?'
}

export function Avatar({ nome, verde }: { nome: string; verde?: boolean }) {
  return <span className={'avatar' + (verde ? ' verde' : '')}>{iniciais(nome)}</span>
}

export function Item(props: { to: string; titulo: ReactNode; sub?: ReactNode; inicio?: ReactNode }) {
  return (
    <li>
      <Link to={props.to} className="item">
        {props.inicio}
        <span className="item-txt">
          <b>{props.titulo}</b>
          {props.sub && <small>{props.sub}</small>}
        </span>
        <Icone nome="seta" tam={18} />
      </Link>
    </li>
  )
}

/** Ação destrutiva em dois toques: o botão troca o texto e só executa no segundo toque. */
export function BotaoConfirmar(props: { rotulo: string; confirmar: string; onConfirmar: () => void }) {
  const [armado, setArmado] = useState(false)
  useEffect(() => {
    if (!armado) return
    const t = setTimeout(() => setArmado(false), 5000)
    return () => clearTimeout(t)
  }, [armado])
  return (
    <button type="button" className={'botao perigo' + (armado ? ' armado' : '')} onClick={() => (armado ? props.onConfirmar() : setArmado(true))}>
      <Icone nome="lixo" tam={18} />
      {armado ? props.confirmar : props.rotulo}
    </button>
  )
}
