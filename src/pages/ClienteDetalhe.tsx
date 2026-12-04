import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { Avatar, BotaoConfirmar, CartaoVisita, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'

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
  if (!c || c.deleted_at)
    return (
      <div className="miolo form">
        <Vazio>Cliente não encontrado.</Vazio>
      </div>
    )
  const fone = c.telefone?.replace(/\D/g, '')
  const area = d.props.reduce((s, p) => s + (p.area_total_ha ?? 0), 0)
  const propPor = new Map(d.props.map((p) => [p.id, p]))

  return (
    <>
      <header className="ceu" style={{ paddingBottom: 44 }}>
        <div className="miolo">
          <div className="mes-linha">
            <Link to="/clientes" className="btn-redondo" aria-label="Voltar">
              <Icone nome="voltar" tam={20} />
            </Link>
            <div />
            <Link to={`/clientes/${c.id}/editar`} className="btn-redondo" aria-label="Editar cliente">
              <Icone nome="editar" tam={18} />
            </Link>
          </div>
          <div className="perfil">
            <Avatar nome={c.nome} className="grande" />
            <div style={{ minWidth: 0 }}>
              <h1>{c.nome}</h1>
              <p>
                {[c.municipio, c.uf].filter(Boolean).join(' - ') || 'Município não informado'}
                {c.cpf_cnpj ? ` · ${c.cpf_cnpj}` : ''}
              </p>
              <div className="cv-chips" style={{ marginTop: 6 }}>
                <span className={'chip ' + (c.status === 'prospect' ? 'ambar' : 'sinal')}>{c.status === 'prospect' ? 'Prospect' : 'Cliente'}</span>
                {c.cultura_principal && <span className="chip vidro">{c.cultura_principal}</span>}
              </div>
            </div>
          </div>
          <div className="acoes-ceu">
            <Link to={`/visitas/nova?cliente=${c.id}`} className="botao medio verde">
              <Icone nome="calmais" tam={18} /> Nova visita
            </Link>
            {fone && (
              <>
                <a className="botao medio vidro" href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer">
                  <Icone nome="whats" tam={18} /> WhatsApp
                </a>
                <a className="botao medio vidro" href={`tel:${fone}`} aria-label={`Ligar para ${c.telefone}`}>
                  <Icone nome="telefone" tam={18} />
                </a>
              </>
            )}
          </div>
        </div>
      </header>
      <div className="miolo">
        <div className="dados">
          <div className="cx">
            <small>Visitas</small>
            <b className="num">{d.visitas.length}</b>
          </div>
          <div className="cx">
            <small>Propriedades</small>
            <b className="num">{d.props.length}</b>
          </div>
          <div className="cx">
            <small>Área</small>
            <b className="num">{area ? `${Math.round(area).toLocaleString('pt-BR')} ha` : '—'}</b>
          </div>
        </div>
        {c._sync === 1 && (
          <div style={{ marginTop: 10 }}>
            <Pendente sync={c._sync} />
          </div>
        )}
        {(() => {
          const end = [[c.logradouro, c.numero].filter(Boolean).join(', '), c.complemento, c.bairro, [c.municipio, c.uf].filter(Boolean).join(' - '), c.cep && `CEP ${c.cep}`].filter(Boolean).join(' · ')
          const linhas: [string, string | null | undefined][] = [
            ['Telefone', c.telefone],
            ['E-mail', c.email],
            ['CPF / CNPJ', c.cpf_cnpj],
            ['Inscrição estadual', c.inscricao_estadual],
            ['Culturas', [c.cultura_principal, ...(c.culturas_secundarias ?? [])].filter(Boolean).join(', ')],
            ['Endereço', end],
            ['Observações', c.observacoes],
          ]
          const vis = linhas.filter(([, x]) => x)
          const faltam = !c.cpf_cnpj || !c.email || !end
          return (
            <>
              {vis.length > 0 && (
                <div className="resumo" style={{ marginTop: 12 }}>
                  {vis.map(([k, x]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b className={k === 'Endereço' || k === 'Observações' ? 'largo' : ''}>{x}</b>
                    </div>
                  ))}
                </div>
              )}
              {faltam && (
                <Link to={`/clientes/${c.id}/editar`} className="linha-acao" style={{ marginTop: 10 }}>
                  <Icone nome="editar" tam={20} />
                  <span>Completar cadastro</span>
                  <Icone nome="seta" tam={18} />
                </Link>
              )}
            </>
          )
        })()}

        <div className="secao">
          <div>
            <h2>Propriedades</h2>
          </div>
          <Link to={`/propriedades/nova?cliente=${c.id}`} className="icone-quadrado" aria-label="Nova propriedade">
            <Icone nome="mais" tam={20} />
          </Link>
        </div>
        {d.props.length === 0 ? (
          <Vazio>Cadastre a fazenda para depois adicionar os talhões.</Vazio>
        ) : (
          <ul className="lista">
            {d.props.map((p) => {
              const ts = d.talhoes.filter((t) => t.propriedade_id === p.id)
              return (
                <li key={p.id}>
                  <Link to={`/propriedades/${p.id}`} className="cl">
                    <span className="avatar verde">
                      <Icone nome="fazenda" tam={22} />
                    </span>
                    <div>
                      <b>{p.nome}</b>
                      <small>
                        {[p.municipio, p.uf].filter(Boolean).join(' - ')}
                        {p.area_total_ha ? ` · ${p.area_total_ha.toLocaleString('pt-BR')} ha` : ''}
                        {ts.length > 0 && ` · ${ts.length} ${ts.length === 1 ? 'talhão' : 'talhões'}`}
                      </small>
                      {ts.length > 0 && (
                        <span className="cv-chips">
                          {[...new Set(ts.map((t) => t.cultura).filter(Boolean))].slice(0, 3).map((cu) => (
                            <span key={cu} className="chip azul-claro">
                              {cu}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                    <Icone nome="seta" tam={20} className="seta" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        <div className="secao">
          <div>
            <h2>Histórico de visitas</h2>
          </div>
        </div>
        {d.visitas.length === 0 ? (
          <Vazio>Nenhuma visita registrada.</Vazio>
        ) : (
          <ul className="lista">
            {d.visitas.map((v) => (
              <li key={v.id}>
                <CartaoVisita v={v} nome={c.nome} local={v.propriedade_id && propPor.get(v.propriedade_id) ? [propPor.get(v.propriedade_id)!.nome, propPor.get(v.propriedade_id)!.municipio].filter(Boolean).join(' · ') : null} />
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 24 }}>
          <BotaoConfirmar rotulo="Excluir cliente" confirmar="Toque de novo para excluir" onConfirmar={async () => {
            await excluir('clientes', c.id)
            nav('/clientes', { replace: true })
          }} />
        </div>
      </div>
    </>
  )
}
