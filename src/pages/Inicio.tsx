import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, getMeta } from '../db'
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
  const { pendentes } = useEstadoSync()
  const d = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.toArray())
    const props = ativos(await db.propriedades.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map(clientes.map((c) => [c.id, c.nome]))
    const propPorId = new Map(props.map((p) => [p.id, p]))
    const mes = hoje.slice(0, 7)
    const visitadosMes = new Set(visitas.filter((v) => hojeLocal(new Date(v.data_hora)).slice(0, 7) === mes).map((v) => v.cliente_id))
    const ultima = new Map<string, string>()
    visitas.forEach((v) => !ultima.has(v.cliente_id) && ultima.set(v.cliente_id, v.data_hora))
    const limite = Date.now() - 30 * 864e5
    const esquecidos = clientes.filter((c) => !ultima.has(c.id) || new Date(ultima.get(c.id)!).getTime() < limite).length
    const vistos = new Set<string>()
    const proximas = visitas
      .filter((v) => {
        if (vistos.has(v.cliente_id)) return false
        vistos.add(v.cliente_id)
        return v.proxima_visita && v.proxima_visita >= hoje
      })
      .sort((a, b) => a.proxima_visita!.localeCompare(b.proxima_visita!))
    return { clientes, talhoes, visitas, nomes, propPorId, visitadosMes: visitadosMes.size, esquecidos, proximas }
  }, [hoje])
  if (!d) return null
  const pct = d.clientes.length ? Math.round((d.visitadosMes / d.clientes.length) * 100) : 0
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
          <Link to="/config" className="btn-redondo claro" aria-label="Minha conta">
            <Icone nome="conta" tam={22} />
          </Link>
        </div>
      </header>

      <div className="miolo">
        <Clima />

        <Link to="/clientes" className="banner">
          <div>
            <b>Sua carteira no mês</b>
            <small>
              {d.clientes.length
                ? `${d.visitadosMes} de ${d.clientes.length} clientes visitados em ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}`
                : 'Cadastre seus clientes para acompanhar a cobertura'}
            </small>
          </div>
          <span className="anel" style={{ ['--p' as string]: pct }} data-v={`${pct}%`} />
        </Link>

        <div className="pilha" style={{ marginTop: 12 }}>
          <Link to="/config" className="linha-acao">
            <Icone nome="pastasync" tam={20} />
            <span>Sincronização pendente</span>
            {pendentes > 0 && <b className="contador ambar num">{pendentes}</b>}
            <Icone nome="seta" tam={18} />
          </Link>
          <Link to="/clientes?filtro=esquecidos" className="linha-acao">
            <Icone nome="alerta" tam={20} />
            <span>Clientes sem visita há 30 dias</span>
            {d.esquecidos > 0 && <b className="contador num">{d.esquecidos}</b>}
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
              const p = v.propriedade_id ? d.propPorId.get(v.propriedade_id) : undefined
              return (
                <CartaoVisita
                  key={v.id}
                  v={v}
                  agendada
                  nome={d.nomes.get(v.cliente_id) ?? 'Cliente'}
                  local={p ? [p.nome, p.municipio].filter(Boolean).join(' · ') : null}
                  status={<span className={'chip ' + (v.proxima_visita === hoje ? 'verde' : 'neutro')}>{quando(v.proxima_visita!, hoje)}</span>}
                  to={`/visitas/nova?cliente=${v.cliente_id}${v.propriedade_id ? '&propriedade=' + v.propriedade_id : ''}`}
                />
              )
            })}
          </div>
        )}

        {d.talhoes.length > 0 && (
          <>
            <div className="secao">
              <div>
                <h2>Talhões da safra</h2>
                <small>
                  {d.talhoes.length} talhões · {Math.round(d.talhoes.reduce((s, t) => s + (t.area_ha ?? 0), 0)).toLocaleString('pt-BR')} ha
                </small>
              </div>
            </div>
            <div className="trilho">
              {d.talhoes.slice(0, 12).map((t) => {
                const p = d.propPorId.get(t.propriedade_id)
                return (
                  <Link key={t.id} to={`/propriedades/${t.propriedade_id}`} className="talhao" style={{ ['--tex' as string]: texturaCultura(t.cultura) }}>
                    <div className="vidro">
                      <b>{p?.nome ?? t.nome}</b>
                      <div className="cv-chips">
                        {t.cultura && <span className="chip azul-claro">{t.cultura}</span>}
                        <span className="cv-linha num">
                          <Icone nome="regua" tam={13} /> {t.area_ha ? `${t.area_ha.toLocaleString('pt-BR')} ha` : 'Área a medir'}
                        </span>
                      </div>
                      <span className="cv-linha">
                        <Icone nome="talhao" tam={13} /> <span>{t.nome}{t.safra ? ` · safra ${t.safra}` : ''}</span>
                      </span>
                      {p && (
                        <span className="cv-linha">
                          <Icone nome="conta" tam={13} /> <span>{d.nomes.get(p.cliente_id)}</span>
                        </span>
                      )}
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
            Nenhuma visita registrada ainda.
            <Link to="/clientes/novo" className="botao medio">
              <Icone nome="mais" tam={18} /> Cadastrar primeiro cliente
            </Link>
          </div>
        ) : (
          <ul className="lista">
            {d.visitas.slice(0, 5).map((v) => {
              const p = v.propriedade_id ? d.propPorId.get(v.propriedade_id) : undefined
              return (
                <li key={v.id}>
                  <CartaoVisita v={v} nome={d.nomes.get(v.cliente_id) ?? 'Cliente'} local={p ? [p.nome, p.municipio].filter(Boolean).join(' · ') : null} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}

