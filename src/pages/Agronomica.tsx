import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, type CategoriaProduto } from '../db'
import { Icone } from '../components/Icone'
import { Vazio } from '../components/ui'
import { CATEGORIAS, nomeCategoria } from '../produtos'

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Aba Agronômica: calculadora de correção e adubação + cadastro de produtos por grupo. */
export default function Agronomica() {
  const [qs, setQs] = useSearchParams()
  const cat = (qs.get('cat') as CategoriaProduto) || 'herbicida'
  const [busca, setBusca] = useState('')
  const d = useLiveQuery(async () => {
    const produtos = ativos(await db.produtos.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const recs = ativos(await db.analises_solo.toArray()).length
    return { produtos, recs }
  }, [])
  if (!d) return null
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
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        <Link to="/analises/nova" className="agro-calc">
          <span className="agro-calc-ico">
            <Icone nome="regua" tam={24} />
          </span>
          <div>
            <b>Calculadora de correção e adubação</b>
            <small>Calagem, gessagem, P e K pelo laudo ou pelas doses{d.recs ? ` · ${d.recs} ${d.recs === 1 ? 'salva' : 'salvas'}` : ''}</small>
          </div>
          <Icone nome="seta" tam={18} />
        </Link>

        <div className="secao" style={{ marginTop: 8 }}>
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
    </>
  )
}
