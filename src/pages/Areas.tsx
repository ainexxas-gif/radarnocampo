import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { Avatar, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { texturaCultura } from '../texturas'

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function haQuanto(iso?: string) {
  if (!iso) return 'Sem visita'
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5)
  return dias <= 0 ? 'Visitada hoje' : dias === 1 ? 'Visitada ontem' : `Visitada há ${dias} dias`
}

export default function Areas() {
  const [aba, setAba] = useState<'areas' | 'produtores'>('areas')
  const [busca, setBusca] = useState('')
  const d = useLiveQuery(async () => {
    const props = ativos(await db.propriedades.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const visitas = ativos(await db.visitas.toArray())
    const ultima = new Map<string, string>()
    visitas.forEach((v) => {
      const k = v.propriedade_id ?? ''
      if (!ultima.has(k) || ultima.get(k)! < v.data_hora) ultima.set(k, v.data_hora)
    })
    return { props, talhoes, clientes, ultima }
  }, [])
  if (!d) return null
  const nomes = new Map(d.clientes.map((c) => [c.id, c.nome]))
  const f = sem(busca)
  const props = d.props
    .filter((p) => !f || sem(`${p.nome} ${nomes.get(p.cliente_id) ?? ''} ${p.municipio ?? ''} ${p.cultura ?? ''}`).includes(f))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const clientes = d.clientes.filter((c) => !f || sem(`${c.nome} ${c.municipio ?? ''}`).includes(f))
  const area = d.props.reduce((s, p) => {
    const ts = d.talhoes.filter((t) => t.propriedade_id === p.id)
    return s + (p.area_total_ha ?? ts.reduce((x, t) => x + (t.area_ha ?? 0), 0))
  }, 0)

  return (
    <>
      <header className="ceu">
        <div className="miolo">
          <div className="mes-linha">
            <div>
              <small className="mini num">
                {d.props.length} {d.props.length === 1 ? 'área' : 'áreas'} · {Math.round(area).toLocaleString('pt-BR')} ha
              </small>
              <h1 className="gigante">Áreas</h1>
            </div>
            <Link to={aba === 'areas' ? '/areas/nova' : '/clientes/novo'} className="botao medio sinal" aria-label={aba === 'areas' ? 'Nova área' : 'Novo produtor'}>
              <Icone nome="mais" tam={18} /> {aba === 'areas' ? 'Nova área' : 'Produtor'}
            </Link>
          </div>
          <label className="busca">
            <Icone nome="busca" tam={18} />
            <input placeholder={aba === 'areas' ? 'Buscar fazenda, produtor, cidade ou cultura' : 'Buscar produtor'} value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        <div className="segmento dois">
          <button className={aba === 'areas' ? 'ativo' : ''} onClick={() => setAba('areas')}>
            Propriedades · {d.props.length}
          </button>
          <button className={aba === 'produtores' ? 'ativo' : ''} onClick={() => setAba('produtores')}>
            Produtores · {d.clientes.length}
          </button>
        </div>

        {aba === 'areas' ? (
          props.length === 0 ? (
            <Vazio>
              {busca ? 'Nada encontrado.' : 'Cadastre a primeira propriedade da safra. Os talhões são opcionais.'}
              {!busca && (
                <Link to="/areas/nova" className="botao medio">
                  <Icone nome="mais" tam={18} /> Cadastrar propriedade
                </Link>
              )}
            </Vazio>
          ) : (
            props.map((p) => {
              const ts = d.talhoes.filter((t) => t.propriedade_id === p.id)
              const culturas = [...new Set([p.cultura, ...ts.map((t) => t.cultura)].filter(Boolean))] as string[]
              const ha = p.area_total_ha ?? ts.reduce((x, t) => x + (t.area_ha ?? 0), 0)
              const ult = d.ultima.get(p.id)
              return (
                <Link key={p.id} to={`/propriedades/${p.id}`} className="area" style={{ ['--tex' as string]: texturaCultura(culturas[0] ?? null) }}>
                  <span className="area-faixa" />
                  <div className="area-corpo">
                    <div className="area-topo">
                      <div>
                        <b>{p.nome}</b>
                        <small>
                          {nomes.get(p.cliente_id)}
                          {(p.municipio || p.uf) && ` · ${[p.municipio, p.uf].filter(Boolean).join(' - ')}`}
                        </small>
                      </div>
                      <Icone nome="seta" tam={20} className="seta" />
                    </div>
                    <div className="cv-chips">
                      {p.safra && <span className="chip azul">Safra {p.safra}</span>}
                      {culturas.slice(0, 3).map((c) => (
                        <span key={c} className="chip azul-claro">
                          {c}
                        </span>
                      ))}
                      <Pendente sync={p._sync} />
                    </div>
                    <div className="area-numeros num">
                      <span>
                        <b>{ha ? ha.toLocaleString('pt-BR') : '—'}</b> ha
                      </span>
                      <span>{ts.length ? <><b>{ts.length}</b> {ts.length === 1 ? 'talhão' : 'talhões'}</> : 'Área única'}</span>
                      <span className={'chip ' + (!ult || Date.now() - new Date(ult).getTime() > 30 * 864e5 ? 'ambar' : 'verde')}>{haQuanto(ult)}</span>
                    </div>
                  </div>
                </Link>
              )
            })
          )
        ) : clientes.length === 0 ? (
          <Vazio>{busca ? 'Nenhum produtor encontrado.' : 'Os produtores aparecem aqui ao cadastrar as propriedades.'}</Vazio>
        ) : (
          <ul className="lista">
            {clientes.map((c) => {
              const n = d.props.filter((p) => p.cliente_id === c.id).length
              return (
                <li key={c.id}>
                  <Link to={`/clientes/${c.id}`} className="cl">
                    <Avatar nome={c.nome} />
                    <div>
                      <b>{c.nome}</b>
                      <small>
                        {[c.municipio, c.uf].filter(Boolean).join(' - ')}
                        {(c.municipio || c.uf) && n > 0 && ' · '}
                        {n > 0 && `${n} ${n === 1 ? 'propriedade' : 'propriedades'}`}
                      </small>
                    </div>
                    <Icone nome="seta" tam={20} className="seta" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}
