import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { UFS } from '../util'

export function Campo(props: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
  tipo?: string
  placeholder?: string
  obrigatorio?: boolean
  modo?: 'decimal' | 'numeric' | 'tel' | 'email' | 'text'
}) {
  return (
    <label className="campo">
      <span>
        {props.rotulo}
        {props.obrigatorio && <b className="obrig"> *</b>}
      </span>
      <input
        type={props.tipo ?? 'text'}
        value={props.valor}
        placeholder={props.placeholder}
        inputMode={props.modo}
        required={props.obrigatorio}
        onChange={(e) => props.onChange(e.target.value)}
      />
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
}) {
  return (
    <label className="campo">
      <span>{props.rotulo}</span>
      <select value={props.valor} onChange={(e) => props.onChange(e.target.value)}>
        {props.vazio !== undefined && <option value="">{props.vazio}</option>}
        {props.opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </label>
  )
}

export function EscolhaUF(props: { valor: string; onChange: (v: string) => void }) {
  return (
    <Escolha rotulo="UF" valor={props.valor} onChange={props.onChange} vazio="—" opcoes={UFS.map((u) => ({ valor: u, rotulo: u }))} />
  )
}

export function Cabecalho(props: { titulo: string; voltar?: string; acao?: ReactNode }) {
  return (
    <div className="cabecalho">
      {props.voltar && (
        <Link to={props.voltar} className="voltar" aria-label="Voltar">
          ‹
        </Link>
      )}
      <h1>{props.titulo}</h1>
      {props.acao}
    </div>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="vazio">{children}</p>
}

export function Info({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  if (valor === null || valor === undefined || valor === '') return null
  return (
    <div className="info">
      <span>{rotulo}</span>
      <div>{valor}</div>
    </div>
  )
}

export function Pendente({ sync }: { sync: 0 | 1 }) {
  return sync === 1 ? <span className="selo-pendente" title="Ainda não enviado ao servidor">não enviado</span> : null
}
