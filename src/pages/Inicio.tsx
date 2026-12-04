import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { fmtDia, hojeLocal } from '../util'
import { Avatar, ChipTipo, Item, Pendente } from '../components/ui'
import { Icone } from '../components/Icone'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

function quando(dia: string, hoje: string) {
  if (dia === hoje) return 'Hoje'
  const amanha = new Date(hoje + 'T12:00:00')
  amanha.setDate(amanha.getDate() + 1)
  if (dia === hojeLocal(amanha)) return 'Amanhã'
  return new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export default function Inicio() {
  const hoje = hojeLocal()
  const d = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.toArray())
    const props = ativos(await db.propriedades.toArray())
    const talhoes = ativos(await db.talhoes.toArray())
    const visitas = ativos(await db.visitas.orderBy('data_hora').reverse().toArray())
    const nomes = new Map(clientes.map((c) => [c.id, c.nome]))
    const nomesProp = new Map(props.map((p) => [p.id, p.nome]))
    // Próxima visita combinada: só a mais recente de cada cliente conta
    const vistos = new Set<string>()
    const proximas = visitas
      .filter((v) => {
        if (vistos.has(v.cliente_id)) return false
        vistos.add(v.cliente_id)
        return v.proxima_visita && v.proxima_visita >= hoje
      })
      .sort((a, b) => a.proxima_visita!.localeCompare(b.proxima_visita!))
    return { nClientes: clientes.length, nTalhoes: talhoes.length, area: talhoes.reduce((s, t) => s + (t.area_ha ?? 0), 0), visitas, nomes, nomesProp, proximas }
  }, [hoje])
  if (!d) return null
  const mes = hoje.slice(0, 7)
  const visitasMes = d.visitas.filter((v) => hojeLocal(new Date(v.data_hora)).slice(0, 7) === mes).length
  const paraHoje = d.proximas.filter((v) => v.proxima_visita === hoje).length
  const agora = new Date()

  return (
    <>
      <section className="hero">
        <div className="hero-in">
          <small>{agora.toLocaleDateString('pt-BR', { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase())}</small>
          <h1>{agora.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</h1>
          <p>
            {saudacao()}!{' '}
            {paraHoje
              ? `Você tem ${paraHoje} ${paraHoje === 1 ? 'visita combinada' : 'visitas combinadas'} para hoje.`
              : d.proximas.length
                ? `Próxima visita: ${quando(d.proximas[0].proxima_visita!, hoje).toLowerCase()}.`
                : 'Nenhuma visita combinada por enquanto.'}
          </p>
        </div>
      </section>
      <div className="numeros">
        <div className="destaque">
          <b>{visitasMes}</b>visitas no mês
        </div>
        <div>
          <b>{d.nClientes}</b>clientes
        </div>
        <div>
          <b>{d.area ? Math.round(d.area).toLocaleString('pt-BR') : d.nTalhoes}</b>
          {d.area ? 'ha em talhões' : 'talhões'}
        </div>
      </div>

      <div className="pagina">
        {d.proximas.length > 0 && (
          <>
            <div className="secao">
              <h2>Próximas visitas</h2>
            </div>
            <div className="carrossel">
              {d.proximas.slice(0, 10).map((v) => (
                <Link key={v.id} to={`/visitas/nova?cliente=${v.cliente_id}${v.propriedade_id ? '&propriedade=' + v.propriedade_id : ''}`} className={'cartao-prox' + (v.proxima_visita === hoje ? ' hoje' : '')}>
                  <b>{d.nomesProp.get(v.propriedade_id ?? '') ?? d.nomes.get(v.cliente_id) ?? 'Cliente'}</b>
                  <span>
                    <ChipTipo tipo={v.tipo} />
                  </span>
                  <small>
                    <Icone nome="calendario" tam={14} /> {quando(v.proxima_visita!, hoje)}
                  </small>
                  {v.propriedade_id && (
                    <small>
                      <Icone nome="clientes" tam={14} /> {d.nomes.get(v.cliente_id)}
                    </small>
                  )}
                </Link>
              ))}
            </div>
          </>
        )}

        <div className="secao">
          <h2>Últimas visitas</h2>
          {d.visitas.length > 0 && (
            <Link to="/visitas" className="botao pequeno claro">
              Ver todas
            </Link>
          )}
        </div>
        {d.visitas.length === 0 ? (
          <div className="vazio">
            <p style={{ margin: '0 0 12px' }}>Nenhuma visita registrada ainda. Comece cadastrando seu primeiro cliente.</p>
            <Link to="/clientes/novo" className="botao">
              <Icone nome="mais" tam={18} /> Cadastrar cliente
            </Link>
          </div>
        ) : (
          <ul className="lista">
            {d.visitas.slice(0, 6).map((v) => (
              <Item
                key={v.id}
                to={`/visitas/${v.id}`}
                inicio={<Avatar nome={d.nomes.get(v.cliente_id) ?? '?'} />}
                titulo={d.nomes.get(v.cliente_id) ?? 'Cliente'}
                sub={
                  <>
                    <ChipTipo tipo={v.tipo} />
                    <Icone nome="relogio" tam={13} />
                    {new Date(v.data_hora).toLocaleDateString('pt-BR') === new Date().toLocaleDateString('pt-BR')
                      ? 'hoje, ' + new Date(v.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                      : fmtDia(hojeLocal(new Date(v.data_hora)))}
                    {v.propriedade_id && d.nomesProp.get(v.propriedade_id) && (
                      <>
                        <Icone nome="pin" tam={13} />
                        {d.nomesProp.get(v.propriedade_id)}
                      </>
                    )}
                    <Pendente sync={v._sync} />
                  </>
                }
              />
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
