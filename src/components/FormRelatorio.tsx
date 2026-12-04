import { useId } from 'react'
import { diasApos, visivel, type Campo, type Modelo, type Produto, type Respostas, type Valor } from '../relatorios'
import { Escolha } from './ui'
import { Icone } from './Icone'

/** Desenha o relatório do assunto escolhido a partir do modelo (relatorios.ts). */
export function FormRelatorio(props: { modelo: Modelo; r: Respostas; onChange: (r: Respostas) => void; produtosUsados?: string[] }) {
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
  return <div className="pilha rel">{out}</div>
}

function CampoRel({ c, v, set, produtosUsados }: { c: Campo; v: Valor | undefined; set: (id: string, v: Valor) => void; produtosUsados?: string[] }) {
  const lista = useId()
  const s = typeof v === 'string' ? v : ''
  const obrig = c.obrigatorio ? <em className="obrig">Obrigatório</em> : null
  switch (c.tipo) {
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
          <input value={s} inputMode={c.tipo === 'numero' ? 'decimal' : undefined} placeholder={c.unidade ?? ''} onChange={(e) => set(c.id, e.target.value)} />
          {c.dica && <em>{c.dica}</em>}
          {c.unidade && !c.dica && <em>{c.unidade}</em>}
          {obrig}
        </label>
      )
  }
}
