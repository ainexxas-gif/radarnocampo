import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { Cabecalho, Info, Pendente, Vazio } from '../components/ui'

export default function PropriedadeDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const d = useLiveQuery(async () => {
    const p = await db.propriedades.get(id!)
    const cliente = p ? await db.clientes.get(p.cliente_id) : undefined
    const talhoes = ativos(await db.talhoes.where('propriedade_id').equals(id!).toArray()).sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }),
    )
    return { p, cliente, talhoes }
  }, [id])
  if (!d) return null
  const p = d.p
  if (!p || p.deleted_at) return <Vazio>Propriedade não encontrada.</Vazio>
  const somaTalhoes = d.talhoes.reduce((s, t) => s + (t.area_ha ?? 0), 0)

  async function apagar() {
    if (!confirm(`Excluir a propriedade ${p!.nome}?`)) return
    await excluir('propriedades', p!.id)
    nav(`/clientes/${p!.cliente_id}`, { replace: true })
  }

  return (
    <div className="pagina">
      <Cabecalho
        titulo={p.nome}
        voltar={`/clientes/${p.cliente_id}`}
        acao={
          <Link to={`/propriedades/${p.id}/editar`} className="botao pequeno claro">
            Editar
          </Link>
        }
      />
      <div className="cartao">
        <Info rotulo="Cliente" valor={d.cliente?.nome} />
        <Info rotulo="Município" valor={[p.municipio, p.uf].filter(Boolean).join(' / ')} />
        <Info rotulo="Área total" valor={p.area_total_ha ? `${p.area_total_ha} ha` : null} />
        <Info
          rotulo="Localização"
          valor={
            p.lat != null &&
            p.lng != null && (
              <a href={`https://www.google.com/maps?q=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
                {p.lat.toFixed(5)}, {p.lng.toFixed(5)} (abrir no mapa)
              </a>
            )
          }
        />
        <Info rotulo="Observações" valor={p.observacoes} />
        <Pendente sync={p._sync} />
      </div>

      <div className="secao">
        <h2>Talhões {somaTalhoes > 0 && <small>({somaTalhoes.toLocaleString('pt-BR')} ha)</small>}</h2>
        <Link to={`/talhoes/novo?propriedade=${p.id}`} className="botao pequeno claro">
          + Talhão
        </Link>
      </div>
      {d.talhoes.length === 0 ? (
        <Vazio>Nenhum talhão cadastrado.</Vazio>
      ) : (
        <ul className="lista">
          {d.talhoes.map((t) => (
            <li key={t.id}>
              <Link to={`/talhoes/${t.id}/editar`}>
                <b>{t.nome}</b>
                <small>
                  {[t.area_ha ? `${t.area_ha.toLocaleString('pt-BR')} ha` : null, t.cultura, t.safra].filter(Boolean).join(' · ')} <Pendente sync={t._sync} />
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to={`/visitas/nova?cliente=${p.cliente_id}&propriedade=${p.id}`} className="botao grande">
        + Nova visita nesta propriedade
      </Link>
      <button className="botao perigo" onClick={apagar}>
        Excluir propriedade
      </button>
    </div>
  )
}
