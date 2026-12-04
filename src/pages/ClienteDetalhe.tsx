import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { Cabecalho, Info, Pendente, Vazio } from '../components/ui'
import { fmtData, TIPOS_VISITA } from '../util'

export default function ClienteDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const d = useLiveQuery(async () => {
    const cliente = await db.clientes.get(id!)
    const props = ativos(await db.propriedades.where('cliente_id').equals(id!).toArray())
    const visitas = ativos(await db.visitas.where('cliente_id').equals(id!).toArray()).sort((a, b) =>
      b.data_hora.localeCompare(a.data_hora),
    )
    return { cliente, props, visitas }
  }, [id])
  if (!d) return null
  const c = d.cliente
  if (!c || c.deleted_at) return <Vazio>Cliente não encontrado.</Vazio>

  async function apagar() {
    if (!confirm(`Excluir o cliente ${c!.nome}?`)) return
    await excluir('clientes', c!.id)
    nav('/clientes', { replace: true })
  }
  const whats = c.telefone?.replace(/\D/g, '')

  return (
    <div className="pagina">
      <Cabecalho
        titulo={c.nome}
        voltar="/clientes"
        acao={
          <Link to={`/clientes/${c.id}/editar`} className="botao pequeno claro">
            Editar
          </Link>
        }
      />
      <div className="cartao">
        <Info rotulo="CPF/CNPJ" valor={c.cpf_cnpj} />
        <Info
          rotulo="Telefone"
          valor={
            c.telefone && (
              <>
                {c.telefone} {whats && <a href={`https://wa.me/55${whats}`} target="_blank" rel="noreferrer">WhatsApp</a>}
              </>
            )
          }
        />
        <Info rotulo="E-mail" valor={c.email} />
        <Info rotulo="Município" valor={[c.municipio, c.uf].filter(Boolean).join(' / ')} />
        <Info rotulo="Observações" valor={c.observacoes} />
        <Pendente sync={c._sync} />
      </div>

      <Link to={`/visitas/nova?cliente=${c.id}`} className="botao grande">
        + Nova visita para este cliente
      </Link>

      <div className="secao">
        <h2>Propriedades</h2>
        <Link to={`/propriedades/nova?cliente=${c.id}`} className="botao pequeno claro">
          + Propriedade
        </Link>
      </div>
      {d.props.length === 0 ? (
        <Vazio>Nenhuma propriedade. Cadastre a fazenda para depois adicionar os talhões.</Vazio>
      ) : (
        <ul className="lista">
          {d.props.map((p) => (
            <li key={p.id}>
              <Link to={`/propriedades/${p.id}`}>
                <b>{p.nome}</b>
                <small>
                  {[p.municipio, p.uf].filter(Boolean).join(' / ')}
                  {p.area_total_ha ? ` · ${p.area_total_ha} ha` : ''} <Pendente sync={p._sync} />
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2>Visitas</h2>
      {d.visitas.length === 0 ? (
        <Vazio>Nenhuma visita registrada.</Vazio>
      ) : (
        <ul className="lista">
          {d.visitas.map((v) => (
            <li key={v.id}>
              <Link to={`/visitas/${v.id}`}>
                <b>{TIPOS_VISITA[v.tipo]}</b>
                <small>
                  {fmtData(v.data_hora)} <Pendente sync={v._sync} />
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button className="botao perigo" onClick={apagar}>
        Excluir cliente
      </button>
    </div>
  )
}
