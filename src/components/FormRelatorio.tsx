import { createContext, useContext, useId, useState } from 'react'
import { diasApos, GRUPOS_DIAGNOSTICO, visivel, type Blocos, type Campo, type Diagnostico, type Modelo, type Produto, type Respostas, type Valor } from '../relatorios'
import type { CategoriaProduto } from '../db'
import { Escolha } from './ui'
import { Icone } from './Icone'

/** Listas de apoio: talhões da propriedade e produtos cadastrados (aba Agronômica). */
type Apoio = { talhoes: string[]; cadastro: Partial<Record<CategoriaProduto, string[]>> }
const ApoioCtx = createContext<Apoio>({ talhoes: [], cadastro: {} })

/** Desenha o relatório do assunto escolhido a partir do modelo (relatorios.ts). */
export function FormRelatorio(props: {
  modelo: Modelo
  r: Respostas
  onChange: (r: Respostas) => void
  produtosUsados?: string[]
  talhoes?: string[]
  cadastro?: Partial<Record<CategoriaProduto, string[]>>
}) {
  const { modelo, r } = props
  const set = (id: string, v: Valor) => {
    const novo = { ...r, [id]: v }
    // Data do plantio preenche os dias após o plantio (dá para corrigir à mão)
    if (id === 'data_plantio' && typeof v === 'string' && v && modelo.campos.some((c) => c.id === 'dap')) novo.dap = diasApos(v)
    props.onChange(novo)
  }
  const campos = modelo.campos.filter((c) => visivel(c, r))
  const out: React.ReactNode[] = []
  for (let i = 0; i < campos.length; i++) {
    const c = campos[i]
    if (c.par && campos[i + 1]) {
      const d = campos[i + 1]
      out.push(
        <div className="linha" key={c.id}>
          <CampoRel c={c} v={r[c.id]} set={set} />
          <CampoRel c={d} v={r[d.id]} set={set} />
        </div>,
      )
      i++
    } else out.push(<CampoRel key={c.id} c={c} v={r[c.id]} set={set} produtosUsados={props.produtosUsados} />)
  }
  return (
    <ApoioCtx.Provider value={{ talhoes: props.talhoes ?? [], cadastro: props.cadastro ?? {} }}>
      <div className="pilha rel">{out}</div>
    </ApoioCtx.Provider>
  )
}

/** Campos de uma entrada (ex.: um talhão dentro da regulagem). */
function Campos({ campos, r, set }: { campos: Campo[]; r: Record<string, Valor>; set: (id: string, v: Valor) => void }) {
  const vis = campos.filter((c) => visivel(c, r))
  const out: React.ReactNode[] = []
  for (let i = 0; i < vis.length; i++) {
    const c = vis[i]
    if (c.par && vis[i + 1]) {
      const d = vis[i + 1]
      out.push(
        <div className="linha" key={c.id}>
          <CampoRel c={c} v={r[c.id]} set={set} />
          <CampoRel c={d} v={r[d.id]} set={set} />
        </div>,
      )
      i++
    } else out.push(<CampoRel key={c.id} c={c} v={r[c.id]} set={set} />)
  }
  return <>{out}</>
}

/** Lista de itens em etiquetas, com campo para adicionar e sugestões tocáveis. */
function Etiquetas({ itens, onChange, sugestoes, placeholder }: { itens: string[]; onChange: (v: string[]) => void; sugestoes: string[]; placeholder: string }) {
  const [t, setT] = useState('')
  const lista = useId()
  const add = (x: string) => {
    const v = x.trim()
    if (v && !itens.some((i) => i.toLowerCase() === v.toLowerCase())) onChange([...itens, v])
    setT('')
  }
  const q = t.trim().toLowerCase()
  const sug = sugestoes.filter((x) => !itens.includes(x) && (!q || x.toLowerCase().includes(q))).slice(0, 14)
  return (
    <div className="etiquetas">
      {itens.length > 0 && (
        <div className="etq-lista">
          {itens.map((x) => (
            <span key={x} className="etq">
              {x}
              <button type="button" aria-label={`Tirar ${x}`} onClick={() => onChange(itens.filter((i) => i !== x))}>
                <Icone nome="fechar" tam={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="etq-add">
        <input
          value={t}
          list={lista}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(t)
            }
          }}
          placeholder={placeholder}
          enterKeyHint="done"
        />
        <button type="button" className="botao peq sinal" onClick={() => add(t)} disabled={!t.trim()}>
          Adicionar
        </button>
      </div>
      {sug.length > 0 && (
        <div className="etq-sug">
          {sug.map((x) => (
            <button type="button" key={x} onClick={() => add(x)}>
              <Icone nome="mais" tam={14} /> {x}
            </button>
          ))}
        </div>
      )}
      <datalist id={lista}>
        {sugestoes.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
    </div>
  )
}

function CampoDiagnosticos({ c, v, set }: { c: Campo; v: Valor | undefined; set: (id: string, v: Valor) => void }) {
  const ds: Diagnostico[] = Array.isArray(v) && v.length && typeof v[0] === 'object' && 'grupo' in (v[0] as object) ? (v as Diagnostico[]) : [{ grupo: '', itens: [] }]
  const mud = (i: number, d: Diagnostico) => set(c.id, ds.map((x, j) => (j === i ? d : x)))
  const grupos = Object.keys(GRUPOS_DIAGNOSTICO)
  return (
    <div className="pilha" style={{ gap: 10 }}>
      <span className="pergunta-t">{c.rotulo}</span>
      {ds.map((d, i) => (
        <div className="bloco diag" key={i}>
          <div className="diag-topo">
            <b>Diagnóstico {ds.length > 1 ? i + 1 : ''}</b>
            {ds.length > 1 && (
              <button type="button" className="eb-limpar" aria-label="Remover diagnóstico" onClick={() => set(c.id, ds.filter((_, j) => j !== i))}>
                <Icone nome="lixo" tam={16} />
              </button>
            )}
          </div>
          <div className="escolhas n3">
            {grupos.map((g) => (
              <button type="button" key={g} className={d.grupo === g ? 'on' : ''} onClick={() => mud(i, { grupo: g, itens: d.grupo === g ? d.itens : [] })}>
                {g}
              </button>
            ))}
          </div>
          {d.grupo && (
            <Etiquetas
              itens={d.itens}
              onChange={(itens) => mud(i, { ...d, itens })}
              sugestoes={GRUPOS_DIAGNOSTICO[d.grupo] ?? []}
              placeholder={d.grupo === 'Pragas' ? 'Ex.: Cigarrinha' : d.grupo === 'Doenças' ? 'Ex.: Ferrugem asiática' : 'Ex.: Tiririca'}
            />
          )}
        </div>
      ))}
      <button type="button" className="botao medio claro" onClick={() => set(c.id, [...ds, { grupo: '', itens: [] }])}>
        <Icone nome="mais" tam={18} /> Adicionar outro diagnóstico
      </button>
      {c.obrigatorio && <em className="obrig">Obrigatório</em>}
    </div>
  )
}

function CampoBlocos({ c, v, set }: { c: Campo; v: Valor | undefined; set: (id: string, v: Valor) => void }) {
  const blocos = c.blocos ?? []
  const atual: Blocos = v && !Array.isArray(v) && typeof v === 'object' ? (v as Blocos) : { tipos: c.fixo ? [blocos[0]?.id] : [], itens: c.fixo ? { [blocos[0]?.id]: [{}] } : {} }
  const salvarB = (b: Blocos) => set(c.id, b)
  const alternar = (id: string) => {
    const on = atual.tipos.includes(id)
    const itens = { ...atual.itens }
    if (!on && !itens[id]?.length) itens[id] = [{}]
    salvarB({ tipos: on ? atual.tipos.filter((x) => x !== id) : [...atual.tipos, id], itens })
  }
  return (
    <div className="pilha" style={{ gap: 12 }}>
      {!c.fixo && (
        <div className="pergunta">
          <span className="pergunta-t">{c.rotulo}</span>
          <small className="suave">Marque uma ou mais. Cada uma pode ter vários talhões.</small>
          <div className="marcar">
            {blocos.map((b) => (
              <label key={b.id}>
                <span>{b.nome}</span>
                <input type="checkbox" checked={atual.tipos.includes(b.id)} onChange={() => alternar(b.id)} />
              </label>
            ))}
          </div>
          {c.obrigatorio && <em className="obrig">Obrigatório</em>}
        </div>
      )}
      {blocos
        .filter((b) => atual.tipos.includes(b.id))
        .map((b) => {
          const es = atual.itens[b.id]?.length ? atual.itens[b.id] : [{}]
          const mudE = (i: number, id: string, x: Valor) => salvarB({ ...atual, itens: { ...atual.itens, [b.id]: es.map((e, j) => (j === i ? { ...e, [id]: x } : e)) } })
          return (
            <div key={b.id} className="pilha" style={{ gap: 10 }}>
              {!c.fixo && <h3 className="bloco-sec">{b.nome}</h3>}
              {es.map((e, i) => (
                <div className="bloco" key={i}>
                  <div className="diag-topo">
                    <b>{typeof e.talhao === 'string' && e.talhao ? e.talhao : `Talhão ${i + 1}`}</b>
                    {es.length > 1 && (
                      <button type="button" className="eb-limpar" aria-label="Remover talhão" onClick={() => salvarB({ ...atual, itens: { ...atual.itens, [b.id]: es.filter((_, j) => j !== i) } })}>
                        <Icone nome="lixo" tam={16} />
                      </button>
                    )}
                  </div>
                  <Campos campos={b.campos} r={e} set={(id, x) => mudE(i, id, x)} />
                </div>
              ))}
              <button type="button" className="botao medio claro" onClick={() => salvarB({ ...atual, itens: { ...atual.itens, [b.id]: [...es, {}] } })}>
                <Icone nome="mais" tam={18} /> Adicionar talhão
              </button>
            </div>
          )
        })}
    </div>
  )
}

function CampoRel({ c, v, set, produtosUsados }: { c: Campo; v: Valor | undefined; set: (id: string, v: Valor) => void; produtosUsados?: string[] }) {
  const lista = useId()
  const apoio = useContext(ApoioCtx)
  const s = typeof v === 'string' ? v : ''
  const obrig = c.obrigatorio ? <em className="obrig">Obrigatório</em> : null
  switch (c.tipo) {
    case 'diagnosticos':
      return <CampoDiagnosticos c={c} v={v} set={set} />
    case 'blocos':
      return <CampoBlocos c={c} v={v} set={set} />
    case 'talhao':
      return (
        <label className="campo">
          <span>{c.rotulo}</span>
          <input value={s} list={lista} onChange={(e) => set(c.id, e.target.value)} placeholder={apoio.talhoes.length ? 'Escolha ou digite o talhão' : 'Nome do talhão'} />
          <datalist id={lista}>
            {apoio.talhoes.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
          {obrig}
        </label>
      )
    case 'cadastro': {
      const arr = Array.isArray(v) ? (v as string[]) : []
      const fonte = apoio.cadastro[c.fonte!] ?? []
      return (
        <div className="pergunta">
          <span className="pergunta-t">{c.rotulo}</span>
          <Etiquetas itens={arr} onChange={(x) => set(c.id, x)} sugestoes={fonte} placeholder={fonte.length ? 'Escolha ou digite' : 'Digite o nome'} />
          {!fonte.length && <small className="suave">Cadastre na aba Agronômica para aparecerem aqui.</small>}
        </div>
      )
    }
    case 'select':
      return <Escolha rotulo={c.rotulo} valor={s} onChange={(x) => set(c.id, x)} vazio="Selecionar" opcoes={[...new Set([...(c.opcoes ?? []), ...(s ? [s] : [])])].map((o) => ({ valor: o, rotulo: o }))} obrigatorio={c.obrigatorio} />
    case 'simnao':
    case 'opcoes': {
      const ops = c.tipo === 'simnao' ? ['Sim', 'Não'] : (c.opcoes ?? [])
      return (
        <div className="pergunta">
          <span className="pergunta-t">{c.rotulo}</span>
          <div className={'escolhas n' + Math.min(ops.length, 3)}>
            {ops.map((o) => (
              <button type="button" key={o} className={s === o ? 'on' : ''} aria-pressed={s === o} onClick={() => set(c.id, s === o ? '' : o)}>
                {o}
              </button>
            ))}
          </div>
          {obrig}
        </div>
      )
    }
    case 'multi': {
      const arr = Array.isArray(v) ? (v as string[]) : []
      return (
        <div className="pergunta">
          <span className="pergunta-t">{c.rotulo}</span>
          {c.dica && <small className="suave">{c.dica}</small>}
          <div className="marcar">
            {(c.opcoes ?? []).map((o) => (
              <label key={o}>
                <span>{o}</span>
                <input type="checkbox" checked={arr.includes(o)} onChange={(e) => set(c.id, e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} />
              </label>
            ))}
          </div>
          {obrig}
        </div>
      )
    }
    case 'data':
      return (
        <label className="data-card">
          <div>
            <b>{c.rotulo}</b>
            <small>Toque para escolher a data</small>
          </div>
          <span className="data-dia num">
            {s ? (
              <>
                <b>{s.slice(8, 10)}</b>
                {new Date(s + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}
              </>
            ) : (
              <Icone nome="calendario" tam={20} />
            )}
          </span>
          <input type="date" value={s} onChange={(e) => set(c.id, e.target.value)} aria-label={c.rotulo} />
        </label>
      )
    case 'produtos': {
      const ps = Array.isArray(v) && v.length ? (v as Produto[]) : [{ produto: '', quantidade: '', recomendacao: '' }]
      const mud = (i: number, k: keyof Produto, x: string) => set(c.id, ps.map((p, j) => (j === i ? { ...p, [k]: x } : p)))
      return (
        <div className="pilha" style={{ gap: 8 }}>
          {ps.map((p, i) => (
            <div className="bloco" key={i}>
              {c.comRecomendacao && (
                <label className="campo">
                  <span>Recomendação</span>
                  <input value={p.recomendacao ?? ''} onChange={(e) => mud(i, 'recomendacao', e.target.value)} placeholder="O que foi recomendado" />
                </label>
              )}
              <label className="campo">
                <span>{c.comRecomendacao ? 'Produto' : c.rotulo}</span>
                <input value={p.produto} list={lista} onChange={(e) => mud(i, 'produto', e.target.value)} placeholder="Nome do produto" />
              </label>
              <label className="campo">
                <span>Quantidade</span>
                <input value={p.quantidade} inputMode="decimal" onChange={(e) => mud(i, 'quantidade', e.target.value)} placeholder="Ex.: 500 mL/ha" />
              </label>
              {ps.length > 1 && (
                <button type="button" className="link-texto" onClick={() => set(c.id, ps.filter((_, j) => j !== i))}>
                  Remover produto
                </button>
              )}
            </div>
          ))}
          <button type="button" className="link-texto" onClick={() => set(c.id, [...ps, { produto: '', quantidade: '', recomendacao: '' }])}>
            + Adicionar produto
          </button>
          <datalist id={lista}>
            {(produtosUsados ?? []).map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
      )
    }
    default:
      return (
        <label className="campo">
          <span>{c.rotulo}</span>
          <input value={s} inputMode={c.tipo === 'numero' ? 'decimal' : undefined} placeholder={c.exemplo ?? c.unidade ?? ''} onChange={(e) => set(c.id, e.target.value)} />
          {c.dica && <em>{c.dica}</em>}
          {c.unidade && !c.dica && <em>{c.unidade}</em>}
          {obrig}
        </label>
      )
  }
}
