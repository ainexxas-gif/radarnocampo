import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { BotaoConfirmar, Cabecalho, Info, Item, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'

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
  if (!p || p.deleted_at) return <div className="pagina"><Vazio>Propriedade não encontrada.</Vazio></div>
  const somaTalhoes = d.talhoes.reduce((s, t) => s + (t.area_ha ?? 0), 0)

  async function apagar() {
        await excluir('propriedades', p!.id)
    nav(`/clientes/${p!.cliente_id}`, { replace: true })
  }

  return (
    <div className="pagina">
      <Cabecalho
        titulo=""
        voltar={`/clientes/${p.cliente_id}`}
        acao={
          <Link to={`/propriedades/${p.id}/editar`} className="botao pequeno contorno">
            <Icone nome="editar" tam={16} /> Editar
          </Link>
        }
      />
      <div className="cartao">
        <div className="ficha-topo">
          <span className="avatar verde">
            <Icone nome="fazenda" tam={24} />
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{p.nome}</h1>
            <small>
              <Link to={`/clientes/${p.cliente_id}`}>{d.cliente?.nome}</Link>
            </small>{' '}
            <Pendente sync={p._sync} />
          </div>
        </div>
        <div className="info-grade">
          <Info rotulo="Município" valor={[p.municipio, p.uf].filter(Boolean).join(' / ')} />
          <Info rotulo="Área total" valor={p.area_total_ha ? `${p.area_total_ha.toLocaleString('pt-BR')} ha` : null} />
          <Info rotulo="Área em talhões" valor={somaTalhoes ? `${somaTalhoes.toLocaleString('pt-BR')} ha` : null} />
          <Info
            rotulo="Sede"
            valor={
              p.lat != null &&
              p.lng != null && (
                <a href={`https://www.google.com/maps?q=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
                  Abrir no mapa
                </a>
              )
            }
          />
          <Info rotulo="Observações" valor={p.observacoes && <p className="pre">{p.observacoes}</p>} largo />
        </div>
      </div>

      <Link to={`/visitas/nova?cliente=${p.cliente_id}&propriedade=${p.id}`} className="botao grande">
        <Icone nome="mais" tam={20} /> Nova visita nesta propriedade
      </Link>

      <div className="secao">
        <h2>Talhões</h2>
        <Link to={`/talhoes/novo?propriedade=${p.id}`} className="botao pequeno claro">
          <Icone nome="mais" tam={16} /> Talhão
        </Link>
      </div>
      {d.talhoes.length === 0 ? (
        <Vazio>Nenhum talhão cadastrado.</Vazio>
      ) : (
        <ul className="lista">
          {d.talhoes.map((t) => (
            <Item
              key={t.id}
              to={`/talhoes/${t.id}/editar`}
              inicio={
                <span className="avatar">
                  <Icone nome="talhao" tam={20} />
                </span>
              }
              titulo={t.nome}
              sub={
                <>
                  {[t.area_ha ? `${t.area_ha.toLocaleString('pt-BR')} ha` : null, t.cultura, t.safra].filter(Boolean).join(' · ')}
                  <Pendente sync={t._sync} />
                </>
              }
            />
          ))}
        </ul>
      )}
      <BotaoConfirmar rotulo="Excluir propriedade" confirmar="Toque de novo para excluir" onConfirmar={apagar} />
    </div>
  )
}
