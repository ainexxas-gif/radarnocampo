import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { Cabecalho, Pendente, Vazio } from '../components/ui'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Clientes() {
  const [busca, setBusca] = useState('')
  const clientes = useLiveQuery(async () => ativos(await db.clientes.orderBy('nome').toArray()), [])
  const filtro = semAcento(busca)
  const lista = (clientes ?? []).filter(
    (c) => !filtro || semAcento(`${c.nome} ${c.municipio ?? ''} ${c.cpf_cnpj ?? ''}`).includes(filtro),
  )
  return (
    <div className="pagina">
      <Cabecalho
        titulo="Clientes"
        acao={
          <Link to="/clientes/novo" className="botao pequeno">
            + Novo
          </Link>
        }
      />
      <input className="busca" placeholder="Buscar por nome, cidade ou CPF/CNPJ" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {clientes && lista.length === 0 && <Vazio>{busca ? 'Nada encontrado.' : 'Nenhum cliente cadastrado ainda.'}</Vazio>}
      <ul className="lista">
        {lista.map((c) => (
          <li key={c.id}>
            <Link to={`/clientes/${c.id}`}>
              <b>{c.nome}</b>
              <small>
                {[c.municipio, c.uf].filter(Boolean).join(' / ')} <Pendente sync={c._sync} />
              </small>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
