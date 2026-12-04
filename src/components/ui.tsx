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
import { useVoltar } from '../navegacao'
import { fecharAviso, useAvisos, useFecharNoVoltar } from '../avisos'
import { atualizarAgora, ehIphone, instalarAgora, jaInstalado, useAtualizacao } from '../atualizacao'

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

/** Link de voltar: retorna para a tela de onde veio (o "para" é só o destino quando não há tela anterior). */
export function LinkVoltar({ para, className, children }: { para: string; className?: string; children: ReactNode }) {
  const { voltar } = useVoltar()
  return (
    <Link
      to={para}
      className={className}
      aria-label="Voltar"
      onClick={(e) => {
        e.preventDefault()
        voltar(para)
      }}
    >
      {children}
    </Link>
  )
}

/** Cabeçalho branco das telas de formulário: X (ou seta) + título + subtítulo. */
export function TopoBranco(props: { titulo: string; sub?: string; voltar: string | (() => void); seta?: boolean }) {
  const ico = <Icone nome={props.seta ? 'voltar' : 'fechar'} tam={22} />
  return (
    <header className="topo-branco">
      <div className="miolo ceu-linha">
        {typeof props.voltar === 'string' ? (
          <LinkVoltar para={props.voltar} className="btn-fechar">
            {ico}
          </LinkVoltar>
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
/** Janela de confirmação dentro do app (não usa o alerta do navegador). */
export function Dialogo(props: { aberto: boolean; titulo: string; texto?: string; confirmar: string; perigo?: boolean; onConfirmar: () => void; onFechar: () => void }) {
  useFecharNoVoltar(props.aberto, props.onFechar)
  if (!props.aberto) return null
  return (
    <div className="folha-fundo dialogo-fundo" onClick={props.onFechar}>
      <div className="folha dialogo" role="alertdialog" aria-modal="true" aria-label={props.titulo} onClick={(e) => e.stopPropagation()}>
        {props.perigo && (
          <span className="dialogo-ico">
            <Icone nome="lixo" tam={22} />
          </span>
        )}
        <b>{props.titulo}</b>
        {props.texto && <p>{props.texto}</p>}
        <div className="dialogo-acoes">
          <button type="button" className="botao claro" onClick={props.onFechar}>
            Cancelar
          </button>
          <button type="button" className={'botao ' + (props.perigo ? 'vermelho' : '')} onClick={props.onConfirmar} autoFocus>
            {props.confirmar}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Botão de excluir: abre a confirmação com botão vermelho. */
export function BotaoConfirmar(props: { rotulo: string; confirmar?: string; texto?: string; onConfirmar: () => void; className?: string }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" className={'botao perigo largo ' + (props.className ?? '')} onClick={() => setAberto(true)}>
        <Icone nome="lixo" tam={18} /> {props.rotulo}
      </button>
      <Dialogo
        aberto={aberto}
        perigo
        titulo={props.rotulo + '?'}
        texto={props.texto ?? 'Logo depois aparece a opção de desfazer, caso tenha sido sem querer.'}
        confirmar={props.confirmar ?? 'Excluir'}
        onFechar={() => setAberto(false)}
        onConfirmar={() => {
          setAberto(false)
          props.onConfirmar()
        }}
      />
    </>
  )
}

/** Avisos no pé da tela, com ação opcional (Desfazer). */
export function Avisos() {
  const l = useAvisos()
  if (!l.length) return null
  return (
    <div className="avisos" role="status" aria-live="polite">
      {l.map((a) => (
        <div key={a.id} className="aviso">
          <span>{a.texto}</span>
          {a.acao && (
            <button
              type="button"
              onClick={() => {
                fecharAviso(a.id)
                a.acao!.fn()
              }}
            >
              {a.acao.rotulo}
            </button>
          )}
        </div>
      ))}
    </div>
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

/** Faixa "Nova versão disponível · Atualizar". */
export function BannerAtualizacao() {
  const { novaVersao } = useAtualizacao()
  if (!novaVersao) return null
  return (
    <div className="nova-versao" role="status">
      <Icone nome="sync" tam={18} />
      <span>Nova versão disponível</span>
      <button type="button" onClick={atualizarAgora}>
        Atualizar
      </button>
    </div>
  )
}

/** Convite para instalar o app (Android/computador com um toque; iPhone com o passo a passo). */
export function CartaoInstalar() {
  const { podeInstalar } = useAtualizacao()
  const [fechado, setFechado] = useState(() => {
    try {
      return localStorage.getItem('rnc.instalar') === 'nao'
    } catch {
      return false
    }
  })
  const [passos, setPassos] = useState(false)
  const iphone = ehIphone()
  if (fechado || jaInstalado() || (!podeInstalar && !iphone)) return null
  const fechar = () => {
    try {
      localStorage.setItem('rnc.instalar', 'nao')
    } catch {
      /* sem armazenamento */
    }
    setFechado(true)
  }
  return (
    <div className="instalar">
      <span className="instalar-ico">
        <Icone nome="baixar" tam={22} />
      </span>
      <div className="instalar-txt">
        <b>Instale o Radar no Campo</b>
        <small>Abre direto da tela inicial, em tela cheia e funciona sem sinal.</small>
        {passos && (
          <ol className="instalar-passos">
            <li>
              Toque em <b>Compartilhar</b> (o quadrado com a seta para cima, embaixo no Safari)
            </li>
            <li>
              Role e toque em <b>Adicionar à Tela de Início</b>
            </li>
            <li>
              Toque em <b>Adicionar</b>
            </li>
          </ol>
        )}
        <div className="instalar-acoes">
          {podeInstalar ? (
            <button type="button" className="botao peq" onClick={() => instalarAgora()}>
              Instalar
            </button>
          ) : (
            !passos && (
              <button type="button" className="botao peq" onClick={() => setPassos(true)}>
                Como instalar
              </button>
            )
          )}
          <button type="button" className="link-texto" onClick={fechar}>
            Agora não
          </button>
        </div>
      </div>
    </div>
  )
}

/** Tela carregando: blocos cinza pulsando no formato da página (no lugar da tela em branco). */
export function Esqueleto({ cartoes = 4 }: { cartoes?: number }) {
  return (
    <div className="esqueleto" aria-busy="true" aria-label="Carregando">
      <div className="esq-topo">
        <div className="miolo">
          <i className="esq-linha curta" />
          <i className="esq-linha titulo" />
        </div>
      </div>
      <div className="miolo esq-lista">
        {Array.from({ length: cartoes }, (_, n) => (
          <div key={n} className="esq-cartao">
            <i className="esq-linha media" />
            <i className="esq-linha" />
            <i className="esq-linha curta" />
          </div>
        ))}
      </div>
    </div>
  )
}
