import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { TIPOS_VISITA, UFS } from '../util'
import type { TipoVisita, Visita } from '../db'
import { contarPendentes, ouvirSync, type EstadoSync } from '../sync'
import { supabase } from '../supabase'
import { Icone } from './Icone'
import { aplicarTema, temaSalvo } from '../tema'
import { useModoOffline } from '../offline'
import { modelo } from '../relatorios'

/** Sol/lua: troca entre tema claro e escuro. */
export function BotaoTema() {
  const [tema, setTema] = useState(temaSalvo())
  useEffect(() => {
    const f = () => setTema(temaSalvo())
    window.addEventListener('tema', f)
    return () => window.removeEventListener('tema', f)
  }, [])
  const escuro = tema === 'dark'
  return (
    <button type="button" className="btn-redondo" onClick={() => aplicarTema(escuro ? 'light' : 'dark')} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} title={escuro ? 'Tema claro' : 'Tema escuro'}>
      <Icone nome={escuro ? 'sol' : 'lua'} tam={20} />
    </button>
  )
}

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

/** Caixa de texto no estilo "complemento": título, subtítulo e contador. */
export function Complemento(props: { titulo: string; sub?: string; valor: string; onChange: (v: string) => void; placeholder?: string; max?: number }) {
  const max = props.max ?? 1000
  return (
    <label className="bloco">
      <span className="bloco-titulo">
        <b>{props.titulo}</b>
        {props.sub && <small>{props.sub}</small>}
      </span>
      <textarea value={props.valor} maxLength={max} placeholder={props.placeholder} onChange={(e) => props.onChange(e.target.value)} />
      <span className="contagem num">
        {props.valor.length}/{max}
      </span>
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
      <select className={props.valor ? '' : 'vazio-sel'} value={props.valor} onChange={(e) => props.onChange(e.target.value)} required={props.obrigatorio}>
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
  return <Escolha rotulo="UF" className="uf" valor={props.valor} onChange={props.onChange} vazio="—" opcoes={UFS.map((u) => ({ valor: u, rotulo: u }))} />
}

/** Cabeçalho branco das telas de formulário: X (ou seta) + título + subtítulo. */
export function TopoBranco(props: { titulo: string; sub?: string; voltar: string | (() => void); seta?: boolean }) {
  const ico = <Icone nome={props.seta ? 'voltar' : 'fechar'} tam={22} />
  return (
    <header className="topo-branco">
      <div className="miolo ceu-linha">
        {typeof props.voltar === 'string' ? (
          <Link to={props.voltar} className="btn-fechar" aria-label="Voltar">
            {ico}
          </Link>
        ) : (
          <button type="button" className="btn-fechar" aria-label="Voltar" onClick={props.voltar}>
            {ico}
          </button>
        )}
        <div>
          <h1>{props.titulo}</h1>
          {props.sub && <small>{props.sub}</small>}
        </div>
      </div>
    </header>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>
}

export function Pendente({ sync }: { sync: 0 | 1 }) {
  return sync === 1 ? <span className="chip ambar">Não enviado</span> : null
}

export function ChipTipo({ tipo, assunto }: { tipo: TipoVisita; assunto?: string | null }) {
  const m = tipo === 'tecnica' ? modelo(assunto) : undefined
  if (m) return <span className="chip tipo">{m.nome}</span>
  return <span className="chip tipo">{tipo === 'tecnica' ? 'Visita técnica' : tipo === 'negocio' ? 'Negócio' : 'Relacionamento'}</span>
}

export function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/).filter((x) => !/^(da|de|do|das|dos|e)$/i.test(x))
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?'
}

export function Avatar({ nome, className }: { nome: string; className?: string }) {
  return <span className={'avatar ' + (className ?? '')}>{iniciais(nome)}</span>
}

const fmtD = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
const fmtH = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')

/** Cartão de visita no padrão da agenda: nome, divisor, chips, data/hora e local. */
export function CartaoVisita(props: {
  v: Visita
  nome: string
  local?: string | null
  status?: ReactNode
  to?: string
  agendada?: boolean
}) {
  const { v } = props
  const conteudo = (
    <>
      <div className="cv-titulo">
        <Icone nome="conta" tam={18} />
        <span>{props.nome}</span>
      </div>
      <div className="cv-corpo">
        <div className="cv-info">
          <div className="cv-chips">
            <ChipTipo tipo={v.tipo} assunto={v.assunto} />
            {props.status}
            {!props.agendada && <Pendente sync={v._sync} />}
          </div>
          <div className="cv-linha num">
            <Icone nome="calendario" tam={14} />
            <span>{fmtD(v.data_hora)}</span>
            <i className="sep" />
            <Icone nome="relogio" tam={14} />
            <span>{fmtH(v.data_hora)}</span>
          </div>
          {props.local && (
            <div className="cv-linha">
              <Icone nome="pin" tam={14} />
              <span>{props.local}</span>
            </div>
          )}
        </div>
        <Icone nome="seta" tam={20} />
      </div>
    </>
  )
  return (
    <Link to={props.to ?? `/visitas/${v.id}`} className="cv">
      {conteudo}
    </Link>
  )
}

/** Ação destrutiva em dois toques. */
export function BotaoConfirmar(props: { rotulo: string; confirmar: string; onConfirmar: () => void; className?: string }) {
  const [armado, setArmado] = useState(false)
  useEffect(() => {
    if (!armado) return
    const t = setTimeout(() => setArmado(false), 5000)
    return () => clearTimeout(t)
  }, [armado])
  return (
    <button type="button" className={'botao perigo largo ' + (armado ? 'armado ' : '') + (props.className ?? '')} onClick={() => (armado ? props.onConfirmar() : setArmado(true))}>
      {armado ? props.confirmar : props.rotulo}
    </button>
  )
}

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

/** Estado de sincronização em texto curto, para o cabeçalho. */
export function useEstadoSync() {
  const online = useOnline()
  const [st, setSt] = useState<EstadoSync>({ rodando: false, ultimoSync: null, erro: null })
  useEffect(() => ouvirSync(setSt), [])
  const pendentes = useLiveQuery(() => contarPendentes(), [], 0)
  const conectado = !!supabase()
  const offline = useModoOffline()
  let texto = 'Tudo sincronizado'
  let cls = ''
  if (offline) [texto, cls] = [pendentes ? `Modo offline · ${pendentes} a enviar` : 'Modo offline · salvo no aparelho', 'off']
  else if (!online) [texto, cls] = [pendentes ? `Sem sinal · ${pendentes} a enviar` : 'Sem sinal · salvo no aparelho', 'off']
  else if (st.rodando) [texto, cls] = ['Sincronizando…', 'pend']
  else if (st.erro) [texto, cls] = ['Erro ao sincronizar', 'erro']
  else if (!conectado) [texto, cls] = ['Salvo no aparelho', 'off']
  else if (pendentes) [texto, cls] = [`${pendentes} a enviar`, 'pend']
  return { texto, cls, pendentes, st, offline }
}

export function PontoSync() {
  const { texto, cls, st } = useEstadoSync()
  return (
    <Link to="/sincronizacao" className={'ponto-sync ' + cls} title={st.erro ?? 'Ver o que falta enviar'} style={{ textDecoration: 'none' }}>
      <i /> {texto}
    </Link>
  )
}

export { TIPOS_VISITA }

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Escolher de uma lista tocando ou procurando pelo nome (lista aberta ao tocar, filtra ao digitar). */
export function EscolhaBusca(props: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
  opcoes: { valor: string; rotulo: string; sub?: string }[]
  placeholder?: string
  obrigatorio?: boolean
}) {
  const sel = props.opcoes.find((o) => o.valor === props.valor)
  const [texto, setTexto] = useState('')
  const [aberto, setAberto] = useState(false)
  const q = semAcento(texto.trim())
  const lista = props.opcoes.filter((o) => !q || semAcento(o.rotulo + ' ' + (o.sub ?? '')).includes(q))
  const escolher = (v: string) => {
    props.onChange(v)
    setTexto('')
    setAberto(false)
  }
  return (
    <div className="campo escolha-busca">
      <span>{props.rotulo}</span>
      <div className={'eb-caixa' + (aberto ? ' aberto' : '')}>
        <Icone nome="busca" tam={18} />
        <input
          value={aberto ? texto : sel?.rotulo ?? ''}
          placeholder={sel && aberto ? sel.rotulo : props.placeholder ?? 'Escolher ou procurar'}
          onFocus={() => setAberto(true)}
          onBlur={() => setTimeout(() => setAberto(false), 150)}
          onChange={(e) => (setTexto(e.target.value), setAberto(true))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && aberto && lista[0]) {
              e.preventDefault()
              escolher(lista[0].valor)
            }
          }}
          autoComplete="off"
          aria-label={props.rotulo}
        />
        {sel && !aberto && (
          <button type="button" className="eb-limpar" aria-label="Limpar" onClick={() => props.onChange('')}>
            <Icone nome="fechar" tam={16} />
          </button>
        )}
        {!sel && !aberto && <Icone nome="baixo" tam={18} />}
      </div>
      {aberto && (
        <div className="eb-lista" onMouseDown={(e) => e.preventDefault()}>
          {lista.length === 0 && <p className="eb-vazio">Nenhum resultado para “{texto}”.</p>}
          {lista.slice(0, 50).map((o) => (
            <button type="button" key={o.valor} className={o.valor === props.valor ? 'on' : ''} onClick={() => escolher(o.valor)}>
              <Avatar nome={o.rotulo} />
              <span>
                {o.rotulo}
                {o.sub && <small>{o.sub}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
      {props.obrigatorio && !sel && <em>Obrigatório</em>}
    </div>
  )
}
