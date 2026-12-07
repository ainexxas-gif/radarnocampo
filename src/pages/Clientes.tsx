import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada } from '../db'
import { hojeLocal } from '../util'
import { Avatar, Pendente, Vazio, Esqueleto } from '../components/ui'
import { Icone } from '../components/Icone'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function haQuanto(iso?: string) {
  if (!iso) return 'Nunca visitado'
  // Dias de calendário (não horas): uma visita ontem às 23h é "ontem", não "hoje"
  const dias = Math.round((Date.parse(hojeLocal()) - Date.parse(hojeLocal(new Date(iso)))) / 864e5)
  return dias <= 0 ? 'Visitado hoje' : dias === 1 ? 'Visitado ontem' : `Visitado há ${dias} dias`
}

export default function Clientes() {
  const [qs, setQs] = useSearchParams()
  const [busca, setBusca] = useState('')
  const filtro = qs.get('filtro') === 'esquecidos' ? 'esquecidos' : 'todos'
  const d = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const props = ativos(await db.propriedades.toArray())
    const visitas = ativos(await db.visitas.toArray())
    const nProps = new Map<string, number>()
    props.forEach((p) => nProps.set(p.cliente_id, (nProps.get(p.cliente_id) ?? 0) + 1))
    const ultima = new Map<string, string>()
    visitas.forEach((v) => {
      if (ehAgendada(v)) return // só conta visita feita
      if (!ultima.has(v.cliente_id) || ultima.get(v.cliente_id)! < v.data_hora) ultima.set(v.cliente_id, v.data_hora)
    })
    return { clientes, nProps, ultima }
  }, [])
  if (!d) return <Esqueleto />
  const limite = Date.now() - 30 * 864e5
  const esquecido = (id: string) => !d.ultima.has(id) || new Date(d.ultima.get(id)!).getTime() < limite
  const nEsq = d.clientes.filter((c) => esquecido(c.id)).length
  const f = semAcento(busca)
  const lista = d.clientes
    .filter((c) => filtro === 'todos' || esquecido(c.id))
    .filter((c) => !f || semAcento(`${c.nome} ${c.municipio ?? ''} ${c.cpf_cnpj ?? ''}`).includes(f))

  return (
    <>
      <header className="ceu topo-lista">
        <div className="miolo">
          <div className="mes-linha">
            <div>
              <small className="mini">{d.clientes.length} {d.clientes.length === 1 ? 'cliente' : 'clientes'} na carteira</small>
              <h1 className="gigante">Clientes</h1>
            </div>
            <Link to="/clientes/novo" className="btn-redondo btn-mais" aria-label="Novo cliente" title="Novo cliente">
              <Icone nome="mais" tam={24} />
            </Link>
          </div>
          <label className="busca">
            <Icone nome="busca" tam={18} />
            <input placeholder="Buscar por nome, cidade ou CPF/CNPJ" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
        </div>
      </header>
      <div className="miolo pilha" style={{ paddingTop: 16 }}>
        <div className="segmento dois">
          <button className={filtro === 'todos' ? 'ativo' : ''} onClick={() => setQs({})}>
            Todos · {d.clientes.length}
          </button>
          <button className={filtro === 'esquecidos' ? 'ativo' : ''} onClick={() => setQs({ filtro: 'esquecidos' })}>
            Sem visita há 30 dias · {nEsq}
          </button>
        </div>
        {lista.length === 0 && (
          <Vazio>
            {busca || filtro !== 'todos' ? 'Nenhum cliente nesse filtro.' : 'Sua carteira está vazia.'}
            {!busca && filtro === 'todos' && (
              <Link to="/clientes/novo" className="botao medio">
                <Icone nome="mais" tam={18} /> Cadastrar cliente
              </Link>
            )}
          </Vazio>
        )}
        <ul className="lista">
          {lista.map((c) => {
            const n = d.nProps.get(c.id) ?? 0
            const esq = esquecido(c.id)
            return (
              <li key={c.id}>
                <Link to={`/clientes/${c.id}`} className="cl">
                  <Avatar nome={c.nome} />
                  <div>
                    <b>{c.nome}</b>
                    <small>
                      {(c.municipio || c.uf) && (
                        <>
                          <Icone nome="pin" tam={13} />
                          {[c.municipio, c.uf].filter(Boolean).join(' - ')}
                          {n > 0 && ' · '}
                        </>
                      )}
                      {n > 0 && `${n} ${n === 1 ? 'propriedade' : 'propriedades'}`}
                    </small>
                    <span className="cv-chips">
                      <span className={'chip ' + (esq ? 'ambar' : 'verde')}>{haQuanto(d.ultima.get(c.id))}</span>
                      <Pendente sync={c._sync} />
                    </span>
                  </div>
                  <Icone nome="seta" tam={20} className="seta" />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
