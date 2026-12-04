import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, type CategoriaProduto } from '../db'
import { Icone } from '../components/Icone'
import { Vazio, Esqueleto } from '../components/ui'
import { CATEGORIAS, nomeCategoria } from '../produtos'
import { fmt } from '../solo'
import { excelRecomendacoes } from '../exportar'

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Aba Agronômica: calculadora de correção e adubação + cadastro de produtos por grupo. */
export default function Agronomica() {
  const [qs, setQs] = useSearchParams()
  const cat = (qs.get('cat') as CategoriaProduto) || 'herbicida'
  const aba = qs.get('aba') === 'calculadora' ? 'calculadora' : 'produtos'
  const irAba = (a: string) => setQs(a === 'calculadora' ? { aba: a } : { cat }, { replace: true })
  const [busca, setBusca] = useState('')
  const d = useLiveQuery(async () => {
    const produtos = ativos(await db.produtos.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const recs = ativos(await db.analises_solo.toArray()).sort((a, b) => (b.data_coleta ?? b.updated_at).localeCompare(a.data_coleta ?? a.updated_at))
    const props = new Map((await db.propriedades.toArray()).map((p) => [p.id, p.nome]))
    const talhoes = new Map((await db.talhoes.toArray()).map((t) => [t.id, t.nome]))
    return { produtos, recs, props, talhoes }
  }, [])
  if (!d) return <Esqueleto />
  const q = semAcento(busca.trim())
  const lista = d.produtos.filter((p) => p.categoria === cat && (!q || semAcento([p.nome, p.ativo, p.fornecedor].join(' ')).includes(q)))
  const conta = (c: string) => d.produtos.filter((p) => p.categoria === c).length

  return (
    <>
      <header className="ceu topo-lista">
        <div className="miolo">
          <div className="mes-linha">
            <div>
              <small className="mini">Ferramentas do consultor</small>
              <h1 className="gigante">Agronômica</h1>
            </div>
          </div>
          <div className="agro-menu" role="tablist">
            <button type="button" role="tab" aria-selected={aba === 'produtos'} className={aba === 'produtos' ? 'on' : ''} onClick={() => irAba('produtos')}>
              <span>
                <Icone nome="broto" tam={22} />
              </span>
              <div>
                <b>Produtos</b>
                <small className="num">{d.produtos.length ? `${d.produtos.length} cadastrados` : 'Seu catálogo'}</small>
              </div>
            </button>
            <button type="button" role="tab" aria-selected={aba === 'calculadora'} className={aba === 'calculadora' ? 'on' : ''} onClick={() => irAba('calculadora')}>
              <span>
                <Icone nome="regua" tam={22} />
              </span>
              <div>
                <b>Calculadora</b>
                <small className="num">{d.recs.length ? `${d.recs.length} ${d.recs.length === 1 ? 'recomendação' : 'recomendações'}` : 'Correção e adubação'}</small>
              </div>
            </button>
          </div>
        </div>
      </header>
      {aba === 'calculadora' ? (
        <div className="miolo pilha" style={{ paddingTop: 16 }}>
          <Link to="/analises/nova" className="agro-calc">
            <span className="agro-calc-ico">
              <Icone nome="mais" tam={24} />
            </span>
            <div>
              <b>Nova recomendação</b>
              <small>Calagem, gessagem, P e K pelo laudo ou digitando as doses</small>
            </div>
            <Icone nome="seta" tam={18} />
          </Link>
          <div className="secao" style={{ marginTop: 8 }}>
            <div>
              <h2>Recomendações salvas</h2>
              <small>{d.recs.length ? 'Toque para abrir, editar ou gerar o PDF' : 'Nenhuma ainda'}</small>
            </div>
            {d.recs.length > 0 && (
              <button type="button" className="botao peq claro" onClick={() => excelRecomendacoes()}>
                <Icone nome="baixar" tam={16} /> Baixar Excel
              </button>
            )}
          </div>
          {d.recs.length === 0 ? (
            <Vazio>As recomendações que você fizer aparecem aqui e também na página da área.</Vazio>
          ) : (
            <div className="lista-recs">
              {d.recs.map((a) => {
                const cal = (a.recomendacao?.calagem ?? {}) as { nc_t_ha?: number | null }
                const ad = (a.recomendacao?.adubacao ?? null) as { p2o5_total?: number; k2o_total?: number } | null
                return (
                  <Link key={a.id} to={`/analises/${a.id}/editar`} className="analise-item">
                    <span className="analise-ico">
                      <Icone nome="regua" tam={20} />
                    </span>
                    <div>
                      <b>
                        {(a.propriedade_id && d.props.get(a.propriedade_id)) || 'Sem área'}
                        {a.talhao_id && d.talhoes.get(a.talhao_id) ? ` · ${d.talhoes.get(a.talhao_id)}` : ''}
                      </b>
                      <small className="num">
                        {a.data_coleta ? new Date(a.data_coleta + 'T12:00').toLocaleDateString('pt-BR') : 'Sem data'}
                        {a.identificacao ? ` · ${a.identificacao}` : ''}
                      </small>
                      <small className="num">
                        Calcário {cal.nc_t_ha == null ? '—' : `${fmt(cal.nc_t_ha, 2)} t/ha`}
                        {ad && (ad.p2o5_total || ad.k2o_total) ? ` · ${fmt(ad.p2o5_total ?? 0, 0)} P₂O₅ · ${fmt(ad.k2o_total ?? 0, 0)} K₂O kg/ha` : ''}
                      </small>
                    </div>
                    <Icone nome="seta" tam={18} />
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        <div className="secao">
          <div>
            <h2>Produtos</h2>
            <small>Cadastre uma vez e use nas recomendações e relatórios</small>
          </div>
          <Link to={`/produtos/novo?categoria=${cat}`} className="icone-quadrado" aria-label="Novo produto" title="Novo produto">
            <Icone nome="mais" tam={20} />
          </Link>
        </div>
        <div className="pilulas-chip">
          {CATEGORIAS.map((c) => (
            <button key={c.id} type="button" className={cat === c.id ? 'on' : ''} onClick={() => setQs({ cat: c.id }, { replace: true })}>
              {c.nome}
              {conta(c.id) > 0 && <i>{conta(c.id)}</i>}
            </button>
          ))}
        </div>
        {conta(cat) > 5 && (
          <label className="busca clara">
            <Icone nome="busca" tam={18} />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, ativo ou fornecedor" />
          </label>
        )}
        {lista.length === 0 ? (
          <Vazio>
            {busca ? 'Nenhum produto com essa busca.' : `Nenhum ${nomeCategoria(cat).toLowerCase()} cadastrado ainda.`}
            {!busca && (
              <Link to={`/produtos/novo?categoria=${cat}`} className="botao medio claro">
                <Icone nome="mais" tam={18} /> Cadastrar {nomeCategoria(cat).toLowerCase()}
              </Link>
            )}
          </Vazio>
        ) : (
          <div className="produtos-grade">
            {lista.map((p) => (
              <Link key={p.id} to={`/produtos/${p.id}/editar`} className="produto-card">
                <div className="produto-topo">
                  <b>{p.nome}</b>
                  {p.dose_ha && <span className="produto-dose num">{p.dose_ha}</span>}
                </div>
                <span className="produto-cat">{nomeCategoria(p.categoria)}</span>
                {p.ativo && (
                  <p>
                    <b>{p.categoria === 'variedade' ? 'Obtentora/ciclo:' : p.categoria === 'adubo' ? 'Formulação:' : 'Ativo/composição:'}</b> {p.ativo}
                  </p>
                )}
                {p.fornecedor && <small>Fornecedor: {p.fornecedor}</small>}
              </Link>
            ))}
          </div>
        )}
      </div>
      )}
    </>
  )
}
