import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { Cabecalho, Escolha, Pendente, Vazio } from '../components/ui'
import { fmtData, TIPOS_VISITA } from '../util'

export default function Visitas() {
  const [tipo, setTipo] = useState('')
  const d = useLiveQuery(async () => {
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map((await db.clientes.toArray()).map((c) => [c.id, c.nome]))
    return { visitas, nomes }
  })
  if (!d) return null
  const lista = d.visitas.filter((v) => !tipo || v.tipo === tipo)
  return (
    <div className="pagina">
      <Cabecalho
        titulo="Visitas"
        acao={
          <Link to="/visitas/nova" className="botao pequeno">
            + Nova
          </Link>
        }
      />
      <Escolha
        rotulo="Tipo"
        valor={tipo}
        onChange={setTipo}
        vazio="Todos"
        opcoes={Object.entries(TIPOS_VISITA).map(([valor, rotulo]) => ({ valor, rotulo }))}
      />
      {lista.length === 0 && <Vazio>Nenhuma visita registrada.</Vazio>}
      <ul className="lista">
        {lista.map((v) => (
          <li key={v.id}>
            <Link to={`/visitas/${v.id}`}>
              <b>{d.nomes.get(v.cliente_id) ?? 'Cliente'}</b>
              <small>
                {TIPOS_VISITA[v.tipo]} · {fmtData(v.data_hora)} <Pendente sync={v._sync} />
              </small>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
