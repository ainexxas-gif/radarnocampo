import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { fmtData, fmtDia, TIPOS_VISITA } from '../util'
import { Pendente, Vazio } from '../components/ui'

export default function Inicio() {
  const dados = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map(clientes.map((c) => [c.id, c.nome]))
    const hoje = new Date().toISOString().slice(0, 10)
    const proximas = visitas
      .filter((v) => v.proxima_visita && v.proxima_visita >= hoje)
      .sort((a, b) => a.proxima_visita!.localeCompare(b.proxima_visita!))
      .slice(0, 5)
    return { nClientes: clientes.length, nTalhoes: talhoes.length, visitas, nomes, proximas }
  })
  if (!dados) return null
  const mes = new Date().toISOString().slice(0, 7)
  const visitasMes = dados.visitas.filter((v) => v.data_hora.startsWith(mes)).length

  return (
    <div className="pagina">
      <Link to="/visitas/nova" className="botao grande">
        + Nova visita
      </Link>

      <div className="numeros">
        <div>
          <b>{dados.nClientes}</b>clientes
        </div>
        <div>
          <b>{dados.nTalhoes}</b>talhões
        </div>
        <div>
          <b>{visitasMes}</b>visitas no mês
        </div>
      </div>

      {dados.proximas.length > 0 && (
        <>
          <h2>Próximas visitas combinadas</h2>
          <ul className="lista">
            {dados.proximas.map((v) => (
              <li key={v.id}>
                <Link to={`/clientes/${v.cliente_id}`}>
                  <b>{dados.nomes.get(v.cliente_id) ?? 'Cliente'}</b>
                  <small>{fmtDia(v.proxima_visita)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Últimas visitas</h2>
      {dados.visitas.length === 0 ? (
        <Vazio>
          Nenhuma visita ainda. Comece <Link to="/clientes/novo">cadastrando um cliente</Link>.
        </Vazio>
      ) : (
        <ul className="lista">
          {dados.visitas.slice(0, 8).map((v) => (
            <li key={v.id}>
              <Link to={`/visitas/${v.id}`}>
                <b>{dados.nomes.get(v.cliente_id) ?? 'Cliente'}</b>
                <small>
                  {TIPOS_VISITA[v.tipo]} · {fmtData(v.data_hora)} <Pendente sync={v._sync} />
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
