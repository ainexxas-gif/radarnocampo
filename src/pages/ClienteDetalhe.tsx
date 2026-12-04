import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada, type Visita } from '../db'
import { excluirComDesfazer } from '../avisos'
import { Avatar, BotaoConfirmar, LinkVoltar, CartaoVisita, Pendente, Vazio, Esqueleto } from '../components/ui'
import { Icone } from '../components/Icone'

export default function ClienteDetalhe() {
  const { id } = useParams()
  const { concluir } = useVoltar()
  const [fProp, setFProp] = useState('')
  const [fTal, setFTal] = useState('')
  const d = useLiveQuery(async () => {
    const cliente = await db.clientes.get(id!)
    const props = ativos(await db.propriedades.where('cliente_id').equals(id!).toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.where('cliente_id').equals(id!).toArray()).sort((a, b) => b.data_hora.localeCompare(a.data_hora))
    return { cliente, props, talhoes, visitas }
  }, [id])
  if (!d) return <Esqueleto />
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
            <LinkVoltar para="/clientes" className="btn-redondo">
              <Icone nome="voltar" tam={20} />
            </LinkVoltar>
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
            <Link to={`/visitas/agendar?cliente=${c.id}`} className="botao medio verde">
              <Icone nome="calmais" tam={18} /> Agendar visita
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
            <b className="num">{d.visitas.filter((v) => !ehAgendada(v)).length}</b>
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

        {(() => {
          const localDe = (v: Visita) => {
            const p = v.propriedade_id ? propPor.get(v.propriedade_id) : undefined
            const t = v.talhao_id ? d.talhoes.find((x) => x.id === v.talhao_id) : undefined
            return p ? [p.nome, t ? t.nome : 'propriedade inteira'].join(' · ') : null
          }
          const agendadas = d.visitas.filter(ehAgendada).sort((a, b) => a.data_hora.localeCompare(b.data_hora))
          const feitas = d.visitas.filter((v) => !ehAgendada(v))
          const talhoesProp = fProp ? d.talhoes.filter((t) => t.propriedade_id === fProp) : []
          const filtradas = feitas.filter((v) => (!fProp || v.propriedade_id === fProp) && (!fTal || (fTal === 'inteira' ? !v.talhao_id : v.talhao_id === fTal)))
          const conta = (pid: string, tid?: string) => feitas.filter((v) => v.propriedade_id === pid && (tid === undefined || (tid === 'inteira' ? !v.talhao_id : v.talhao_id === tid))).length
          return (
            <>
              {agendadas.length > 0 && (
                <>
                  <div className="secao">
                    <div>
                      <h2>Visitas agendadas</h2>
                    </div>
                  </div>
                  <ul className="lista">
                    {agendadas.map((v) => (
                      <li key={v.id}>
                        <CartaoVisita v={v} agendada nome={c.nome} local={localDe(v)} status={<span className="chip azul-claro">Agendada</span>} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="secao">
                <div>
                  <h2>Histórico de visitas</h2>
                  <small>
                    {filtradas.length} {filtradas.length === 1 ? 'visita' : 'visitas'}
                    {fProp ? ` em ${propPor.get(fProp)?.nome ?? ''}` : ''}
                    {fTal && fTal !== 'inteira' ? ` · ${d.talhoes.find((t) => t.id === fTal)?.nome ?? ''}` : fTal === 'inteira' ? ' · propriedade inteira' : ''}
                  </small>
                </div>
              </div>
              {d.props.length > 0 && feitas.length > 0 && (
                <div className="filtro-hist">
                  <div className="pilulas rolar">
                    <button type="button" className={!fProp ? 'on' : ''} onClick={() => { setFProp(''); setFTal('') }}>
                      Todas · {feitas.length}
                    </button>
                    {d.props.map((p) => (
                      <button type="button" key={p.id} className={fProp === p.id ? 'on' : ''} onClick={() => { setFProp(p.id); setFTal('') }}>
                        {p.nome} · {conta(p.id)}
                      </button>
                    ))}
                  </div>
                  {talhoesProp.length > 0 && (
                    <div className="pilulas rolar sub">
                      <button type="button" className={!fTal ? 'on' : ''} onClick={() => setFTal('')}>
                        Todos os talhões
                      </button>
                      <button type="button" className={fTal === 'inteira' ? 'on' : ''} onClick={() => setFTal('inteira')}>
                        Propriedade inteira · {conta(fProp, 'inteira')}
                      </button>
                      {talhoesProp.map((t) => (
                        <button type="button" key={t.id} className={fTal === t.id ? 'on' : ''} onClick={() => setFTal(t.id)}>
                          {t.nome} · {conta(fProp, t.id)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {filtradas.length === 0 ? (
                <Vazio>{feitas.length ? 'Nenhuma visita nesse filtro.' : 'Nenhuma visita registrada.'}</Vazio>
              ) : (
                <ul className="lista">
                  {filtradas.map((v) => (
                    <li key={v.id}>
                      <CartaoVisita v={v} nome={c.nome} local={localDe(v)} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        })()}
        <div style={{ marginTop: 24 }}>
          <BotaoConfirmar rotulo="Excluir cliente" onConfirmar={async () => {
            await excluirComDesfazer('clientes', c.id, 'Cliente excluído.')
            concluir('/clientes')
          }} />
        </div>
      </div>
    </>
  )
}
