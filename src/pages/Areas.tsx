import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada } from '../db'
import { hojeLocal } from '../util'
import { Pendente, Vazio, Esqueleto } from '../components/ui'
import { Icone } from '../components/Icone'
import { texturaCultura } from '../texturas'

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function haQuanto(iso?: string) {
  if (!iso) return 'Sem visita'
  // Dias de calendário (não horas): uma visita ontem às 23h é "ontem", não "hoje"
  const dias = Math.round((Date.parse(hojeLocal()) - Date.parse(hojeLocal(new Date(iso)))) / 864e5)
  return dias <= 0 ? 'Visitada hoje' : dias === 1 ? 'Visitada ontem' : `Visitada há ${dias} dias`
}

export default function Areas() {
  const aba = 'areas' as 'areas' | 'produtores'
  const [busca, setBusca] = useState('')
  const d = useLiveQuery(async () => {
    const props = ativos(await db.propriedades.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const visitas = ativos(await db.visitas.toArray())
    const ultima = new Map<string, string>()
    visitas.forEach((v) => {
      if (ehAgendada(v)) return // só conta visita feita
      const k = v.propriedade_id ?? ''
      if (!ultima.has(k) || ultima.get(k)! < v.data_hora) ultima.set(k, v.data_hora)
    })
    return { props, talhoes, clientes, ultima }
  }, [])
  if (!d) return <Esqueleto />
  const nomes = new Map(d.clientes.map((c) => [c.id, c.nome]))
  const f = sem(busca)
  const props = d.props
    .filter((p) => !f || sem(`${p.nome} ${nomes.get(p.cliente_id) ?? ''} ${p.municipio ?? ''} ${p.cultura ?? ''}`).includes(f))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const area = d.props.reduce((s, p) => {
    const ts = d.talhoes.filter((t) => t.propriedade_id === p.id)
    return s + (p.area_total_ha ?? ts.reduce((x, t) => x + (t.area_ha ?? 0), 0))
  }, 0)

  return (
    <>
      <header className="ceu topo-lista">
        <div className="miolo">
          <div className="mes-linha">
            <div>
              <small className="mini num">
                {d.props.length} {d.props.length === 1 ? 'área' : 'áreas'} · {Math.round(area).toLocaleString('pt-BR')} ha
              </small>
              <h1 className="gigante">Áreas</h1>
            </div>
            <Link to="/areas/nova" className="btn-redondo btn-mais" aria-label="Nova área" title="Nova área">
              <Icone nome="mais" tam={24} />
            </Link>
          </div>
          <label className="busca">
            <Icone nome="busca" tam={18} />
            <input placeholder={aba === 'areas' ? 'Buscar fazenda, produtor, cidade ou cultura' : 'Buscar produtor'} value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        {props.length === 0 ? (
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
          )}
      </div>
    </>
  )
}
