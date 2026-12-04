import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { Avatar, Cabecalho, ChipTipo, Item, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { fmtData, TIPOS_VISITA } from '../util'

export default function Visitas() {
  const [tipo, setTipo] = useState('')
  const d = useLiveQuery(async () => {
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map((await db.clientes.toArray()).map((c) => [c.id, c.nome]))
    const nomesProp = new Map((await db.propriedades.toArray()).map((p) => [p.id, p.nome]))
    return { visitas, nomes, nomesProp }
  })
  if (!d) return null
  const lista = d.visitas.filter((v) => !tipo || v.tipo === tipo)
  const conta = (t: string) => d.visitas.filter((v) => v.tipo === t).length
  return (
    <div className="pagina">
      <Cabecalho titulo="Visitas" />
      <div className="tipos" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <button className={tipo === '' ? 'ativo' : ''} onClick={() => setTipo('')}>
          Todas · {d.visitas.length}
        </button>
        {Object.entries(TIPOS_VISITA).map(([valor, rotulo]) => (
          <button key={valor} className={tipo === valor ? 'ativo' : ''} onClick={() => setTipo(tipo === valor ? '' : valor)}>
            {rotulo.replace('Relacionamento', 'Relac.')} · {conta(valor)}
          </button>
        ))}
      </div>
      {lista.length === 0 && <Vazio>{d.visitas.length ? 'Nenhuma visita desse tipo.' : 'Nenhuma visita registrada. Use o botão + abaixo para registrar a primeira.'}</Vazio>}
      <ul className="lista">
        {lista.map((v) => (
          <Item
            key={v.id}
            to={`/visitas/${v.id}`}
            inicio={<Avatar nome={d.nomes.get(v.cliente_id) ?? '?'} />}
            titulo={d.nomes.get(v.cliente_id) ?? 'Cliente'}
            sub={
              <>
                <ChipTipo tipo={v.tipo} />
                <Icone nome="relogio" tam={13} />
                {fmtData(v.data_hora)}
                {v.propriedade_id && d.nomesProp.get(v.propriedade_id) && (
                  <>
                    <Icone nome="pin" tam={13} />
                    {d.nomesProp.get(v.propriedade_id)}
                  </>
                )}
                <Pendente sync={v._sync} />
              </>
            }
          />
        ))}
      </ul>
    </div>
  )
}
