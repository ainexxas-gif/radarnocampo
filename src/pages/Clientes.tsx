import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { Avatar, Cabecalho, Item, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Clientes() {
  const [busca, setBusca] = useState('')
  const d = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const props = ativos(await db.propriedades.toArray())
    const nProps = new Map<string, number>()
    props.forEach((p) => nProps.set(p.cliente_id, (nProps.get(p.cliente_id) ?? 0) + 1))
    return { clientes, nProps }
  }, [])
  const filtro = semAcento(busca)
  const lista = (d?.clientes ?? []).filter((c) => !filtro || semAcento(`${c.nome} ${c.municipio ?? ''} ${c.cpf_cnpj ?? ''}`).includes(filtro))
  return (
    <div className="pagina">
      <Cabecalho
        titulo="Clientes"
        acao={
          <Link to="/clientes/novo" className="botao pequeno">
            <Icone nome="mais" tam={16} /> Novo
          </Link>
        }
      />
      {d && d.clientes.length > 0 && <p className="sub">{d.clientes.length} {d.clientes.length === 1 ? 'cliente na carteira' : 'clientes na carteira'}</p>}
      <label className="busca">
        <Icone nome="busca" tam={18} />
        <input placeholder="Buscar por nome, cidade ou CPF/CNPJ" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar cliente" />
      </label>
      {d && lista.length === 0 && <Vazio>{busca ? 'Nenhum cliente encontrado com essa busca.' : 'Nenhum cliente cadastrado ainda. Toque em "Novo" para começar.'}</Vazio>}
      <ul className="lista">
        {lista.map((c) => {
          const n = d?.nProps.get(c.id) ?? 0
          return (
            <Item
              key={c.id}
              to={`/clientes/${c.id}`}
              inicio={<Avatar nome={c.nome} />}
              titulo={c.nome}
              sub={
                <>
                  {(c.municipio || c.uf) && (
                    <>
                      <Icone nome="pin" tam={13} />
                      {[c.municipio, c.uf].filter(Boolean).join(' / ')}
                    </>
                  )}
                  {n > 0 && <span>· {n} {n === 1 ? 'propriedade' : 'propriedades'}</span>}
                  <Pendente sync={c._sync} />
                </>
              }
            />
          )
        })}
      </ul>
    </div>
  )
}
