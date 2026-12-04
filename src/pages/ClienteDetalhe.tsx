import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { Avatar, BotaoConfirmar, Cabecalho, ChipTipo, Info, Item, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { fmtData, fmtDia } from '../util'

export default function ClienteDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const d = useLiveQuery(async () => {
    const cliente = await db.clientes.get(id!)
    const props = ativos(await db.propriedades.where('cliente_id').equals(id!).toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.where('cliente_id').equals(id!).toArray()).sort((a, b) => b.data_hora.localeCompare(a.data_hora))
    return { cliente, props, talhoes, visitas }
  }, [id])
  if (!d) return null
  const c = d.cliente
  if (!c || c.deleted_at) return <div className="pagina"><Vazio>Cliente não encontrado.</Vazio></div>

  async function apagar() {
    await excluir('clientes', c!.id)
    nav('/clientes', { replace: true })
  }
  const fone = c.telefone?.replace(/\D/g, '')
  const proxima = d.visitas[0]?.proxima_visita

  return (
    <div className="pagina">
      <Cabecalho
        titulo=""
        voltar="/clientes"
        acao={
          <Link to={`/clientes/${c.id}/editar`} className="botao pequeno contorno">
            <Icone nome="editar" tam={16} /> Editar
          </Link>
        }
      />
      <div className="cartao">
        <div className="ficha-topo">
          <Avatar nome={c.nome} />
          <div>
            <h1 style={{ margin: 0, fontSize: 22, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{c.nome}</h1>
            <small>{[c.municipio, c.uf].filter(Boolean).join(' / ') || 'Município não informado'}</small> <Pendente sync={c._sync} />
          </div>
        </div>
        {fone && (
          <div className="atalhos">
            <a className="botao pequeno whats" href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer">
              <Icone nome="whats" tam={16} /> WhatsApp
            </a>
            <a className="botao pequeno contorno" href={`tel:${fone}`}>
              <Icone nome="telefone" tam={16} /> {c.telefone}
            </a>
          </div>
        )}
        <div className="info-grade">
          <Info rotulo="CPF/CNPJ" valor={c.cpf_cnpj} />
          <Info rotulo="E-mail" valor={c.email} />
          <Info rotulo="Visitas" valor={d.visitas.length || null} />
          <Info rotulo="Próxima visita" valor={proxima ? fmtDia(proxima) : null} />
          <Info rotulo="Observações" valor={c.observacoes && <p className="pre">{c.observacoes}</p>} largo />
        </div>
      </div>

      <Link to={`/visitas/nova?cliente=${c.id}`} className="botao grande">
        <Icone nome="mais" tam={20} /> Nova visita
      </Link>

      <div className="secao">
        <h2>Propriedades</h2>
        <Link to={`/propriedades/nova?cliente=${c.id}`} className="botao pequeno claro">
          <Icone nome="mais" tam={16} /> Propriedade
        </Link>
      </div>
      {d.props.length === 0 ? (
        <Vazio>Nenhuma propriedade. Cadastre a fazenda para depois adicionar os talhões.</Vazio>
      ) : (
        <ul className="lista">
          {d.props.map((p) => {
            const ts = d.talhoes.filter((t) => t.propriedade_id === p.id)
            return (
              <Item
                key={p.id}
                to={`/propriedades/${p.id}`}
                inicio={
                  <span className="avatar verde">
                    <Icone nome="fazenda" tam={20} />
                  </span>
                }
                titulo={p.nome}
                sub={
                  <>
                    {[p.municipio, p.uf].filter(Boolean).join(' / ')}
                    {p.area_total_ha ? ` · ${p.area_total_ha.toLocaleString('pt-BR')} ha` : ''}
                    {ts.length > 0 && ` · ${ts.length} ${ts.length === 1 ? 'talhão' : 'talhões'}`}
                    <Pendente sync={p._sync} />
                  </>
                }
              />
            )
          })}
        </ul>
      )}

      <h2>Histórico de visitas</h2>
      {d.visitas.length === 0 ? (
        <Vazio>Nenhuma visita registrada.</Vazio>
      ) : (
        <ul className="lista">
          {d.visitas.map((v) => (
            <Item
              key={v.id}
              to={`/visitas/${v.id}`}
              titulo={fmtData(v.data_hora)}
              sub={
                <>
                  <ChipTipo tipo={v.tipo} />
                  {v.observacoes && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{v.observacoes}</span>}
                  <Pendente sync={v._sync} />
                </>
              }
            />
          ))}
        </ul>
      )}
      <BotaoConfirmar rotulo="Excluir cliente" confirmar="Toque de novo para excluir" onConfirmar={apagar} />
    </div>
  )
}
