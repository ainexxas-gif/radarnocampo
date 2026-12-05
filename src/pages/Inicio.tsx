import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada, getMeta, type Visita } from '../db'
import { definirModoOffline, useModoOffline } from '../offline'
import { modelo } from '../relatorios'
import type { Rascunho } from '../rascunho'
import { fmtHora, hojeLocal } from '../util'
import { CartaoVisita, ChipTipo, Pendente, PontoSync, useEstadoSync, Esqueleto } from '../components/ui'
import { Icone } from '../components/Icone'
import { BotaoTema, CartaoInstalar } from '../components/ui'
import { descreverTempo, useClima } from '../clima'
import { texturaCultura } from '../texturas'

function quando(dia: string, hoje: string) {
  if (dia === hoje) return 'Hoje'
  const a = new Date(hoje + 'T12:00:00')
  a.setDate(a.getDate() + 1)
  if (dia === hojeLocal(a)) return 'Amanhã'
  return new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

function Clima() {
  const { clima, erro } = useClima()
  const t = clima ? descreverTempo(clima.codigo) : null
  return (
    <div className="clima">
      <div className="cx clima-grande">
        <small>{clima?.cidade ?? (erro ? 'Clima indisponível' : 'Buscando sua região…')}</small>
        <div className="temp num">
          <Icone nome={t?.icone ?? 'nuvem2'} tam={30} />
          {clima ? `${clima.temp}º` : '--'}
        </div>
        <span>{t?.texto ?? (erro ? 'Libere a localização' : ' ')}</span>
      </div>
      <div className="clima-col">
        <div className="cx cx-linha">
          <Icone nome="termometro" tam={18} className="ico-quente" />
          <div>
            <small>Temp. máxima</small>
            <b className="num">{clima ? `${clima.max}º` : '--'}</b>
          </div>
        </div>
        <div className="cx cx-linha">
          <Icone nome="termometro" tam={18} className="ico-frio" />
          <div>
            <small>Temp. mínima</small>
            <b className="num">{clima ? `${clima.min}º` : '--'}</b>
          </div>
        </div>
      </div>
      <div className="clima-rodape">
        <div className="cx cx-linha">
          <Icone nome="gota" tam={18} className="ico-azul" />
          <div>
            <small>Umidade</small>
            <b className="num">{clima ? `${clima.umidade}%` : '--'}</b>
          </div>
        </div>
        <div className="cx cx-linha">
          <Icone nome="vento" tam={18} className="ico-azul" />
          <div>
            <small>Vel. do vento</small>
            <b className="num">{clima ? `${clima.vento.toLocaleString('pt-BR')} km/h` : '--'}</b>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Inicio() {
  const hoje = hojeLocal()
  const [nome, setNome] = useState('')
  useEffect(() => {
    getMeta<string>('nome_usuario').then((n) => setNome(n?.split(' ')[0] ?? ''))
  }, [])
  const { pendentes, st } = useEstadoSync()
  const offline = useModoOffline()
  const rascunho = useLiveQuery(async () => ((await db.meta.get('rascunho_visita'))?.valor as Rascunho | undefined) ?? null, [])
  const d = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.toArray())
    const props = ativos(await db.propriedades.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map(clientes.map((c) => [c.id, c.nome]))
    const propPorId = new Map(props.map((p) => [p.id, p]))
    const mes = hoje.slice(0, 7)
    const talPorId = new Map(talhoes.map((t) => [t.id, t]))
    const visitadasMes = new Set(visitas.filter((v) => !ehAgendada(v) && v.propriedade_id && hojeLocal(new Date(v.data_hora)).slice(0, 7) === mes).map((v) => v.propriedade_id))
    const ultima = new Map<string, string>()
    visitas.forEach((v) => !ehAgendada(v) && v.propriedade_id && !ultima.has(v.propriedade_id) && ultima.set(v.propriedade_id, v.data_hora))
    const limite = Date.now() - 30 * 864e5
    const esquecidas = props.filter((p) => !ultima.has(p.id) || new Date(ultima.get(p.id)!).getTime() < limite).length
    // Próximas: visitas planejadas até amanhã (D+1), inclusive as atrasadas
    const amanha = hojeLocal(new Date(Date.now() + 864e5))
    const proximas = visitas.filter((v) => ehAgendada(v) && hojeLocal(new Date(v.data_hora)) <= amanha).sort((a, b) => a.data_hora.localeCompare(b.data_hora))
    // Últimas: relatórios feitos hoje e nos 2 dias anteriores (D-2)
    const desde = hojeLocal(new Date(Date.now() - 2 * 864e5))
    const ultimas = visitas.filter((v) => !ehAgendada(v) && hojeLocal(new Date(v.data_hora)) >= desde)
    const areas = props
      .map((p) => {
        const ts = talhoes.filter((t) => t.propriedade_id === p.id)
        const ha = p.area_total_ha ?? ts.reduce((x, t) => x + (t.area_ha ?? 0), 0)
        return { p, ts, ha, ult: ultima.get(p.id) }
      })
      .sort((a, b) => (b.ult ?? '').localeCompare(a.ult ?? ''))
    return { clientes, props, areas, visitas, nomes, propPorId, talPorId, visitadasMes: visitadasMes.size, esquecidas, proximas, ultimas }
  }, [hoje])
  if (!d) return <Esqueleto />
  const pct = d.props.length ? Math.round((d.visitadasMes / d.props.length) * 100) : 0
  const ondeFoi = (v: { propriedade_id: string | null; talhao_id: string | null; cliente_id: string }) => {
    const p = v.propriedade_id ? d.propPorId.get(v.propriedade_id) : undefined
    const t = v.talhao_id ? d.talPorId.get(v.talhao_id) : undefined
    return {
      nome: d.nomes.get(v.cliente_id) ?? 'Produtor',
      local: [p?.nome, t?.nome, p?.municipio].filter(Boolean).join(' · ') || null,
    }
  }
  const h = new Date().getHours()

  return (
    <>
      <header className="ceu redondo">
        <div className="miolo ceu-linha ola">
          <div>
            <h1>
              {h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}
              {nome ? `, ${nome}` : ''}
            </h1>
            <PontoSync />
          </div>
          <button
            type="button"
            role="switch"
            className={'chave-rede' + (offline ? ' off' : '')}
            onClick={() => definirModoOffline(!offline)}
            aria-checked={!offline}
            aria-label={offline ? 'Desligado da internet (OFF). Toque para ligar' : 'Ligado na internet (ON). Toque para desligar'}
          >
            <span className="chave-ponto" />
            <span className="chave-txt">{offline ? 'OFF' : 'ON'}</span>
          </button>
          <BotaoTema />
          <Link to="/config" className="btn-redondo" aria-label="Minha conta" title="Minha conta">
            <Icone nome="conta" tam={20} />
          </Link>
        </div>
      </header>

      <div className="miolo">
        {offline && (
          <div className="faixa-offline">
            <Icone nome="semsinal" tam={20} />
            <span>Modo offline: o app não usa internet e guarda tudo no aparelho.</span>
            <button className="botao peq branco" onClick={() => definirModoOffline(false)}>
              Desligar
            </button>
          </div>
        )}
        <CartaoInstalar />
        {rascunho && (
          <Link to="/visitas/nova" className="pendente-card">
            <span className="assunto-ico">
              <Icone nome="relatorio" tam={20} />
            </span>
            <div>
              <b>Relatório pendente</b>
              <small>
                {[d.nomes.get(rascunho.f.cliente_id ?? ''), modelo(rascunho.f.assunto)?.nome].filter(Boolean).join(' · ') || 'Visita em andamento'} · toque para finalizar
              </small>
            </div>
            <Icone nome="seta" tam={18} />
          </Link>
        )}

        <Clima />

        <Link to="/areas" className="banner">
          <div>
            <b>Cobertura da safra</b>
            <small>
              {d.props.length
                ? `${d.visitadasMes} de ${d.props.length} áreas visitadas em ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}`
                : 'Cadastre suas áreas para acompanhar a cobertura'}
            </small>
          </div>
          <span className="anel" style={{ ['--p' as string]: pct }} data-v={`${pct}%`} />
        </Link>

        <div className="pilha" style={{ marginTop: 12 }}>
          {(pendentes > 0 || st.rodando || st.erro) && (
            <Link to="/sincronizacao" className="linha-acao">
              <Icone nome="pastasync" tam={20} />
              <span>{st.rodando ? 'Sincronizando…' : st.erro ? 'Erro ao sincronizar' : offline ? 'Guardado para enviar depois' : 'Sincronização pendente'}</span>
              {pendentes > 0 && <b className="contador ambar num">{pendentes}</b>}
              <Icone nome="seta" tam={18} />
            </Link>
          )}
          {d.esquecidas > 0 && (
            <Link to="/areas" className="linha-acao">
              <Icone nome="alerta" tam={20} />
              <span>{d.esquecidas === 1 ? '1 área sem visita há 30 dias' : `${d.esquecidas} áreas sem visita há 30 dias`}</span>
              <b className="contador num">{d.esquecidas}</b>
              <Icone nome="seta" tam={18} />
            </Link>
          )}
        </div>

        <div className="secao">
          <div>
            <h2>Próximas visitas</h2>
            <small>Hoje e amanhã</small>
          </div>
          <Link to="/visitas/agendar" className="icone-quadrado" aria-label="Agendar visita" title="Agendar visita">
            <Icone nome="calmais" tam={20} />
          </Link>
        </div>
        {d.proximas.length === 0 ? (
          <div className="vazio">
            Nada agendado para hoje e amanhã.
            <Link to="/visitas/agendar" className="botao medio">
              <Icone nome="calmais" tam={18} /> Agendar visita
            </Link>
          </div>
        ) : (
          <div className="trilho">
            {d.proximas.slice(0, 12).map((v) => {
              const o = ondeFoi(v)
              return (
                <CartaoVisita
                  key={v.id}
                  v={v}
                  agendada
                  nome={o.nome}
                  local={o.local}
                  status={(() => {
                    const dia = hojeLocal(new Date(v.data_hora))
                    return <span className={'chip ' + (dia < hoje ? 'ambar' : dia === hoje ? 'verde' : 'neutro')}>{dia < hoje ? 'Atrasada' : quando(dia, hoje)}</span>
                  })()}
                  to={`/visitas/${v.id}`}
                />
              )
            })}
          </div>
        )}

        {d.areas.length > 0 && (
          <>
            <div className="secao">
              <div>
                <h2>Suas áreas na safra</h2>
                <small>
                  {d.areas.length} {d.areas.length === 1 ? 'propriedade' : 'propriedades'} · {Math.round(d.areas.reduce((s, a) => s + a.ha, 0)).toLocaleString('pt-BR')} ha
                </small>
              </div>
              <div className="secao-acoes">
                <Link to="/areas" className="botao peq claro">
                  Ver todas
                </Link>
                <Link to="/areas/nova" className="icone-quadrado" aria-label="Nova área" title="Nova área">
                  <Icone nome="mais" tam={20} />
                </Link>
              </div>
            </div>
            <div className="trilho">
              {d.areas.slice(0, 12).map(({ p, ts, ha }) => {
                const cultura = p.cultura ?? ts.find((t) => t.cultura)?.cultura ?? null
                return (
                  <Link key={p.id} to={`/propriedades/${p.id}`} className="talhao" style={{ ['--tex' as string]: texturaCultura(cultura) }}>
                    <div className="vidro">
                      <b>{p.nome}</b>
                      <div className="cv-chips">
                        {cultura && <span className="chip azul-claro">{cultura}</span>}
                        <span className="cv-linha num">
                          <Icone nome="regua" tam={13} /> {ha ? `${ha.toLocaleString('pt-BR')} ha` : 'Área a medir'}
                        </span>
                      </div>
                      <span className="cv-linha">
                        <Icone nome="talhao" tam={13} /> <span>{ts.length ? `${ts.length} ${ts.length === 1 ? 'talhão' : 'talhões'}` : 'Propriedade inteira'}{p.safra ? ` · safra ${p.safra}` : ''}</span>
                      </span>
                      <span className="cv-linha">
                        <Icone nome="conta" tam={13} /> <span>{d.nomes.get(p.cliente_id)}</span>
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </>
        )}

        <div className="secao">
          <div>
            <h2>Últimas visitas</h2>
            <small>Hoje e nos 2 dias anteriores</small>
          </div>
          <Link to="/visitas" className="botao peq claro">
            Agenda
          </Link>
        </div>
        {d.ultimas.length === 0 ? (
          <div className="vazio">{d.props.length ? 'Nenhum relatório nos últimos 2 dias.' : 'Comece cadastrando a primeira área da safra.'}</div>
        ) : (
          <ul className="recolhidas">
            {d.ultimas.map((v) => (
              <UltimaVisita key={v.id} v={v} {...ondeFoi(v)} />
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

/** Última visita recolhida: só o cliente; a setinha abre tipo, data, hora e local. */
function UltimaVisita({ v, nome, local }: { v: Visita; nome: string; local: string | null }) {
  const [aberta, setAberta] = useState(false)
  const quando = new Date(v.data_hora)
  return (
    <li className={'recolhida' + (aberta ? ' aberta' : '')}>
      <button type="button" className="recolhida-topo" onClick={() => setAberta(!aberta)} aria-expanded={aberta}>
        <span className="recolhida-ico">
          <Icone nome="conta" tam={18} />
        </span>
        <b>{nome}</b>
        <Icone nome="baixo" tam={20} className="recolhida-seta" />
      </button>
      {aberta && (
        <div className="recolhida-corpo">
          <div className="cv-chips">
            <ChipTipo tipo={v.tipo} assunto={v.assunto} />
            <Pendente sync={v._sync} />
          </div>
          <div className="cv-linha num">
            <Icone nome="calendario" tam={14} /> <span>{quando.toLocaleDateString('pt-BR')}</span>
            <i className="sep" />
            <Icone nome="relogio" tam={14} /> <span>{fmtHora(v.data_hora)}</span>
          </div>
          {local && (
            <div className="cv-linha">
              <Icone nome="pin" tam={14} /> <span>{local}</span>
            </div>
          )}
          <Link to={`/visitas/${v.id}`} className="botao peq claro">
            Abrir relatório <Icone nome="seta" tam={16} />
          </Link>
        </div>
      )}
    </li>
  )
}

