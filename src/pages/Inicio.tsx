import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, getMeta } from '../db'
import { definirModoOffline, useModoOffline } from '../offline'
import { modelo } from '../relatorios'
import type { Rascunho } from '../rascunho'
import { hojeLocal } from '../util'
import { CartaoVisita, PontoSync, useEstadoSync } from '../components/ui'
import { Icone } from '../components/Icone'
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
    const visitadasMes = new Set(visitas.filter((v) => v.propriedade_id && hojeLocal(new Date(v.data_hora)).slice(0, 7) === mes).map((v) => v.propriedade_id))
    const ultima = new Map<string, string>()
    visitas.forEach((v) => v.propriedade_id && !ultima.has(v.propriedade_id) && ultima.set(v.propriedade_id, v.data_hora))
    const limite = Date.now() - 30 * 864e5
    const esquecidas = props.filter((p) => !ultima.has(p.id) || new Date(ultima.get(p.id)!).getTime() < limite).length
    const vistos = new Set<string>()
    const proximas = visitas
      .filter((v) => {
        const k = v.talhao_id ?? v.propriedade_id ?? v.cliente_id
        if (vistos.has(k)) return false
        vistos.add(k)
        return v.proxima_visita && v.proxima_visita >= hoje
      })
      .sort((a, b) => a.proxima_visita!.localeCompare(b.proxima_visita!))
    const areas = props
      .map((p) => {
        const ts = talhoes.filter((t) => t.propriedade_id === p.id)
        const ha = p.area_total_ha ?? ts.reduce((x, t) => x + (t.area_ha ?? 0), 0)
        return { p, ts, ha, ult: ultima.get(p.id) }
      })
      .sort((a, b) => (b.ult ?? '').localeCompare(a.ult ?? ''))
    return { clientes, props, areas, visitas, nomes, propPorId, talPorId, visitadasMes: visitadasMes.size, esquecidas, proximas }
  }, [hoje])
  if (!d) return null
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
              {h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}
              {nome ? `, ${nome}` : ''}
            </h1>
            <PontoSync />
          </div>
          <button
            className={'btn-redondo btn-offline' + (offline ? ' on' : '')}
            onClick={() => definirModoOffline(!offline)}
            aria-pressed={offline}
            aria-label={offline ? 'Desligar modo offline' : 'Ligar modo offline'}
            title={offline ? 'Modo offline ligado' : 'Ficar offline'}
          >
            <Icone nome={offline ? 'semsinal' : 'nuvem'} tam={20} />
          </button>
          <Link to="/config" className="btn-redondo claro" aria-label="Minha conta">
            <Icone nome="conta" tam={22} />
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
        <div className="acoes-rapidas">
          <Link to="/visitas/nova" className="botao sinal">
            <Icone nome="calmais" tam={20} /> Registrar visita
          </Link>
          <Link to="/areas/nova" className="botao">
            <Icone nome="fazenda" tam={20} /> Nova área
          </Link>
        </div>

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
          <Link to="/areas" className="linha-acao">
            <Icone nome="alerta" tam={20} />
            <span>Áreas sem visita há 30 dias</span>
            {d.esquecidas > 0 && <b className="contador num">{d.esquecidas}</b>}
            <Icone nome="seta" tam={18} />
          </Link>
        </div>

        <div className="secao">
          <div>
            <h2>Próximas visitas</h2>
            <small>Combinadas nas últimas visitas</small>
          </div>
          <Link to="/visitas/nova" className="icone-quadrado" aria-label="Nova visita">
            <Icone nome="calmais" tam={20} />
          </Link>
        </div>
        {d.proximas.length === 0 ? (
          <div className="vazio">Nenhuma visita combinada. Ao registrar uma visita, marque a data da próxima.</div>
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
                  status={<span className={'chip ' + (v.proxima_visita === hoje ? 'verde' : 'neutro')}>{quando(v.proxima_visita!, hoje)}</span>}
                  to={v.talhao_id ? `/visitas/nova?talhao=${v.talhao_id}` : v.propriedade_id ? `/visitas/nova?propriedade=${v.propriedade_id}` : `/visitas/nova?cliente=${v.cliente_id}`}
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
              <Link to="/areas" className="botao peq claro">
                Ver todas
              </Link>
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
          </div>
          {d.visitas.length > 0 && (
            <Link to="/visitas" className="botao peq claro">
              Agenda
            </Link>
          )}
        </div>
        {d.visitas.length === 0 ? (
          <div className="vazio">
            {d.props.length ? 'Nenhuma visita registrada ainda.' : 'Comece cadastrando a primeira área da safra.'}
            <Link to={d.props.length ? '/visitas/nova' : '/areas/nova'} className="botao medio">
              <Icone nome="mais" tam={18} /> {d.props.length ? 'Registrar visita' : 'Cadastrar área'}
            </Link>
          </div>
        ) : (
          <ul className="lista">
            {d.visitas.slice(0, 5).map((v) => {
              const o = ondeFoi(v)
              return (
                <li key={v.id}>
                  <CartaoVisita v={v} nome={o.nome} local={o.local} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}

