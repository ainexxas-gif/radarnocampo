import { Link, useParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada } from '../db'
import { excluirComDesfazer } from '../avisos'
import { BotaoConfirmar, LinkVoltar, Pendente, Vazio, Esqueleto } from '../components/ui'
import { modelo } from '../relatorios'
import { Icone } from '../components/Icone'
import { LinkMapa } from '../components/Mapa'
import { texturaCultura } from '../texturas'
import { fmt, indices } from '../solo'

export default function PropriedadeDetalhe() {
  const { id } = useParams()
  const { concluir } = useVoltar()
  const d = useLiveQuery(async () => {
    const p = await db.propriedades.get(id!)
    const cliente = p ? await db.clientes.get(p.cliente_id) : undefined
    const talhoes = ativos(await db.talhoes.where('propriedade_id').equals(id!).toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    const visitas = ativos(await db.visitas.where('propriedade_id').equals(id!).toArray()).sort((a, b) => b.data_hora.localeCompare(a.data_hora))
    const analises = ativos(await db.analises_solo.where('propriedade_id').equals(id!).toArray()).sort((a, b) => (b.data_coleta ?? '').localeCompare(a.data_coleta ?? ''))
    return { p, cliente, talhoes, visitas, nVisitas: visitas.length, analises }
  }, [id])
  if (!d) return <Esqueleto />
  const p = d.p
  if (!p || p.deleted_at)
    return (
      <div className="miolo form">
        <Vazio>Propriedade não encontrada.</Vazio>
      </div>
    )
  const soma = d.talhoes.reduce((s, t) => s + (t.area_ha ?? 0), 0)

  return (
    <>
      <header className="ceu" style={{ paddingBottom: 44 }}>
        <div className="miolo">
          <div className="mes-linha">
            <LinkVoltar para="/areas" className="btn-redondo">
              <Icone nome="voltar" tam={20} />
            </LinkVoltar>
            <div />
            <Link to={`/propriedades/${p.id}/editar`} className="btn-redondo" aria-label="Editar propriedade">
              <Icone nome="editar" tam={18} />
            </Link>
          </div>
          <div className="perfil">
            <span className="avatar grande">
              <Icone nome="fazenda" tam={28} />
            </span>
            <div style={{ minWidth: 0 }}>
              <h1>{p.nome}</h1>
              <p>
                <Link to={`/clientes/${p.cliente_id}`} style={{ color: 'inherit' }}>{d.cliente?.nome}</Link>
                {(p.municipio || p.uf) && ` · ${[p.municipio, p.uf].filter(Boolean).join(' - ')}`}
              </p>
              <div className="cv-chips" style={{ marginTop: 6 }}>
                {p.safra && <span className="chip sinal">Safra {p.safra}</span>}
                {p.cultura && <span className="chip vidro">{p.cultura}</span>}
              </div>
            </div>
          </div>
          <div className="acoes-ceu">
            <Link to={`/visitas/agendar?propriedade=${p.id}`} className="botao medio sinal">
              <Icone nome="calmais" tam={18} /> {d.talhoes.length ? 'Visitar propriedade' : 'Registrar visita'}
            </Link>
            {p.lat != null && p.lng != null && (
              <LinkMapa className="botao medio vidro" p={{ lat: p.lat, lng: p.lng, titulo: p.nome, sub: [p.municipio, p.uf].filter(Boolean).join(' - ') }}>
                <Icone nome="pin" tam={18} /> Ver no mapa
              </LinkMapa>
            )}
          </div>
        </div>
      </header>
      <div className="miolo">
        <div className="dados">
          <div className="cx">
            <small>Área total</small>
            <b className="num">{p.area_total_ha ? `${p.area_total_ha.toLocaleString('pt-BR')} ha` : '—'}</b>
          </div>
          <div className="cx">
            <small>Em talhões</small>
            <b className="num">{soma ? `${soma.toLocaleString('pt-BR')} ha` : '—'}</b>
          </div>
          <div className="cx">
            <small>Visitas</small>
            <b className="num">{d.nVisitas}</b>
          </div>
        </div>
        {p._sync === 1 && (
          <div style={{ marginTop: 10 }}>
            <Pendente sync={p._sync} />
          </div>
        )}
        {p.observacoes && (
          <div className="resumo" style={{ marginTop: 12 }}>
            <div>
              <small>Observações</small>
              <b className="largo">{p.observacoes}</b>
            </div>
          </div>
        )}
        <div className="secao">
          <div>
            <h2>Talhões</h2>
            <small>{d.talhoes.length ? `${d.talhoes.length} cadastrados` : 'Nenhum ainda'}</small>
          </div>
          <Link to={`/talhoes/novo?propriedade=${p.id}`} className="icone-quadrado" aria-label="Novo talhão">
            <Icone nome="mais" tam={20} />
          </Link>
        </div>
        {d.talhoes.length === 0 ? (
          <Vazio>
            Sem talhões: as visitas ficam na propriedade inteira. Se quiser acompanhar por área, divida em talhões.
            <Link to={`/propriedades/${p.id}/editar`} className="botao medio claro">
              <Icone nome="talhao" tam={18} /> Dividir em talhões
            </Link>
          </Vazio>
        ) : (
          <div className="pilha">
            {d.talhoes.map((t) => {
              const ult = d.visitas.find((v) => v.talhao_id === t.id && !ehAgendada(v))
              return (
                <div key={t.id} className="th" style={{ ['--tex' as string]: texturaCultura(t.cultura ?? p.cultura) }}>
                  <span className="th-tex" />
                  <div>
                    <b>{t.nome}</b>
                    <small className="num">
                      {[t.area_ha ? `${t.area_ha.toLocaleString('pt-BR')} ha` : null, t.cultura].filter(Boolean).join(' · ') || 'Sem área e cultura'}
                    </small>
                    <small>{ult ? `Última visita ${new Date(ult.data_hora).toLocaleDateString('pt-BR')}` : 'Ainda sem visita'}</small>
                  </div>
                  <Link to={`/talhoes/${t.id}/editar`} className="editar" aria-label={`Editar ${t.nome}`}>
                    <Icone nome="editar" tam={16} />
                  </Link>
                  <Link to={`/visitas/agendar?talhao=${t.id}`} className="botao peq">
                    Visitar
                  </Link>
                </div>
              )
            })}
          </div>
        )}
        <div className="secao">
          <div>
            <h2>Análise de solo e correção</h2>
            <small>{d.analises.length ? `${d.analises.length} ${d.analises.length === 1 ? 'laudo' : 'laudos'}` : 'Nenhuma ainda'}</small>
          </div>
          <Link to={`/analises/nova?propriedade=${p.id}`} className="icone-quadrado" aria-label="Nova análise de solo">
            <Icone nome="mais" tam={20} />
          </Link>
        </div>
        {d.analises.length === 0 ? (
          <Vazio>Lance o laudo para o app calcular a calagem e a gessagem, ou digite as doses direto.</Vazio>
        ) : (
          <div className="pilha">
            {d.analises.map((a) => {
              const i = indices(a.camadas?.['0-20'] ?? {})
              const cal = (a.recomendacao?.calagem ?? {}) as { nc_t_ha?: number | null }
              const ges = (a.recomendacao?.gessagem ?? {}) as { indicado?: boolean; dose_kg_ha?: number | null }
              const ad = (a.recomendacao?.adubacao ?? null) as { p2o5_total?: number; k2o_total?: number } | null
              return (
                <Link key={a.id} to={`/analises/${a.id}/editar`} className="analise-item">
                  <span className="analise-ico">
                    <Icone nome="broto" tam={20} />
                  </span>
                  <div>
                    <b>
                      {d.talhoes.find((t) => t.id === a.talhao_id)?.nome ?? 'Propriedade inteira'}
                      {a.identificacao ? ` · ${a.identificacao}` : ''}
                    </b>
                    <small className="num">
                      {a.data_coleta ? new Date(a.data_coleta + 'T12:00').toLocaleDateString('pt-BR') : 'Sem data'}
                      {a.recomendacao?.modo === 'direto' ? ' · doses informadas' : ` · V% ${fmt(i.v, 0)} · CTC ${fmt(i.ctc, 1)}`}
                    </small>
                    {ad && (ad.p2o5_total || ad.k2o_total) ? (
                      <small className="num">
                        Adubação {fmt(ad.p2o5_total ?? 0, 0)} kg P₂O₅ · {fmt(ad.k2o_total ?? 0, 0)} kg K₂O por ha
                      </small>
                    ) : null}
                    <small className="num">
                      Calcário {cal.nc_t_ha == null ? '—' : `${fmt(cal.nc_t_ha, 2)} t/ha`} · Gesso {ges.indicado ? (ges.dose_kg_ha ? `${fmt(ges.dose_kg_ha, 0)} kg/ha` : 'indicado') : 'não'}
                    </small>
                  </div>
                  <Icone nome="seta" tam={18} />
                </Link>
              )
            })}
          </div>
        )}
        <div className="secao">
          <div>
            <h2>Histórico</h2>
          </div>
        </div>
        {d.visitas.length === 0 ? (
          <Vazio>As visitas registradas nesta área aparecem aqui.</Vazio>
        ) : (
          (() => {
            const feitas = d.visitas.filter((v) => !ehAgendada(v))
            const prox = d.visitas.filter((v) => ehAgendada(v)).at(-1)
            const u = feitas[0]
            const nomeT = (tid?: string | null) => (tid ? (d.talhoes.find((t) => t.id === tid)?.nome ?? 'Talhão') : 'Propriedade inteira')
            return (
              <Link to={`/propriedades/${p.id}/historico`} className="analise-item hist-resumo">
                <span className="analise-ico">
                  <Icone nome="relogio" tam={20} />
                </span>
                <div>
                  <b>
                    {feitas.length} {feitas.length === 1 ? 'visita feita' : 'visitas feitas'}
                  </b>
                  {u && (
                    <small className="num">
                      Última: {new Date(u.data_hora).toLocaleDateString('pt-BR')} · {modelo(u.assunto)?.nome ?? 'Visita'} · {nomeT(u.talhao_id)}
                    </small>
                  )}
                  {prox && <small className="num">Próxima: {new Date(prox.data_hora).toLocaleDateString('pt-BR')} · {nomeT(prox.talhao_id)}</small>}
                  <small className="hist-ver">Ver histórico completo</small>
                </div>
                <Icone nome="seta" tam={18} />
              </Link>
            )
          })()
        )}
        <div style={{ marginTop: 24 }}>
          <BotaoConfirmar rotulo="Excluir propriedade" onConfirmar={async () => {
            await excluirComDesfazer('propriedades', p.id, 'Propriedade excluída.')
            concluir('/areas')
          }} />
        </div>
      </div>
    </>
  )
}
