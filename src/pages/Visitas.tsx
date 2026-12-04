import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada } from '../db'
import { hojeLocal } from '../util'
import { CartaoVisita, Esqueleto } from '../components/ui'
import { Icone } from '../components/Icone'
import { excelVisitas } from '../exportar'

const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Visitas() {
  const hoje = hojeLocal()
  const [sel, setSel] = useState(hoje)
  // No computador a agenda já abre no calendário do mês
  const [aberto, setAberto] = useState(() => window.matchMedia?.('(min-width: 1024px)').matches ?? false)
  const [buscando, setBuscando] = useState(false)
  const [busca, setBusca] = useState('')
  const faixa = useRef<HTMLDivElement>(null)
  const ano = Number(sel.slice(0, 4))
  const mes = Number(sel.slice(5, 7)) - 1

  const d = useLiveQuery(async () => {
    const visitas = ativos(await db.visitas.toArray())
    const nomes = new Map((await db.clientes.toArray()).map((c) => [c.id, c.nome]))
    const props = new Map((await db.propriedades.toArray()).map((p) => [p.id, p]))
    return { visitas, nomes, props }
  })

  const dias = useMemo(() => {
    const m = new Map<string, number>()
    d?.visitas.forEach((v) => {
      const k = hojeLocal(new Date(v.data_hora))
      m.set(k, (m.get(k) ?? 0) + 1)
    })
    return m
  }, [d])

  useEffect(() => {
    faixa.current?.querySelector('.sel')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [sel, aberto])

  if (!d) return <Esqueleto />
  const ultimo = new Date(ano, mes + 1, 0).getDate()
  const nomeMes = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase())
  const mudaMes = (delta: number) => {
    const n = new Date(ano, mes + delta, 1)
    const dia = Math.min(Number(sel.slice(8)), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate())
    setSel(iso(n.getFullYear(), n.getMonth(), dia))
  }

  // Grade do mês (com dias do mês anterior/seguinte em cinza)
  const inicioSem = new Date(ano, mes, 1).getDay()
  const grade: { k: string; n: number; fora: boolean }[] = []
  for (let i = inicioSem; i > 0; i--) {
    const x = new Date(ano, mes, 1 - i)
    grade.push({ k: hojeLocal(x), n: x.getDate(), fora: true })
  }
  for (let n = 1; n <= ultimo; n++) grade.push({ k: iso(ano, mes, n), n, fora: false })
  while (grade.length % 7) {
    const x = new Date(ano, mes + 1, grade.length - inicioSem - ultimo + 1)
    grade.push({ k: hojeLocal(x), n: x.getDate(), fora: true })
  }

  const local = (pid: string | null) => {
    const p = pid ? d.props.get(pid) : undefined
    return p ? [p.nome, p.municipio, p.uf].filter(Boolean).join(' · ') : null
  }
  const doDia = d.visitas.filter((v) => hojeLocal(new Date(v.data_hora)) === sel).sort((a, b) => a.data_hora.localeCompare(b.data_hora))
  const feitas = doDia.filter((v) => !ehAgendada(v))
  const agendadas = doDia.filter(ehAgendada)
  const resultado = buscando && busca.trim() ? d.visitas.filter((v) => sem(d.nomes.get(v.cliente_id) ?? '').includes(sem(busca))).sort((a, b) => b.data_hora.localeCompare(a.data_hora)) : null

  return (
    <>
      <header className="ceu">
        <div className="miolo">
          <div className="mes-linha">
            <div>
              <small className="mini num">{ano}</small>
              <button className={'mes-btn' + (aberto ? ' aberto' : '')} onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
                <h1 className="gigante">{nomeMes}</h1>
                <Icone nome="baixo" tam={22} />
              </button>
            </div>
            {aberto && (
              <>
                <button className="btn-redondo" onClick={() => mudaMes(-1)} aria-label="Mês anterior">
                  <Icone nome="voltar" tam={18} />
                </button>
                <button className="btn-redondo" onClick={() => mudaMes(1)} aria-label="Próximo mês">
                  <Icone nome="seta" tam={18} />
                </button>
              </>
            )}
            {sel !== hoje && !buscando && (
              <button className="botao peq branco hoje-btn" onClick={() => setSel(hoje)}>
                Hoje
              </button>
            )}
            <button className="btn-redondo" onClick={() => excelVisitas()} aria-label="Baixar Excel da agenda" title="Baixar Excel da agenda">
              <Icone nome="baixar" tam={20} />
            </button>
            <button className="btn-redondo" onClick={() => setBuscando(!buscando)} aria-label="Buscar visita">
              <Icone nome={buscando ? 'fechar' : 'busca'} tam={20} />
            </button>
          </div>

          {buscando && (
            <label className="busca">
              <Icone nome="busca" tam={18} />
              <input autoFocus placeholder="Buscar visitas por cliente" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
          )}

          {!buscando &&
            (aberto ? (
              <div className="cal">
                {SEM.map((s) => (
                  <span key={s}>{s}</span>
                ))}
                {grade.map((g) => (
                  <button key={g.k} className={(g.fora ? 'fora ' : '') + (dias.has(g.k) ? 'tem ' : '') + (g.k === hoje ? 'hoje ' : '') + (g.k === sel ? 'sel' : '')} onClick={() => setSel(g.k)} aria-label={`Dia ${g.n}${dias.has(g.k) ? `, ${dias.get(g.k)} visita(s)` : ''}`}>
                    <span>{g.n}</span>
                    {dias.has(g.k) && <em className="cal-qtd num">{dias.get(g.k)}</em>}
                  </button>
                ))}
              </div>
            ) : (
              <div className="dias" ref={faixa}>
                {Array.from({ length: ultimo }, (_, i) => {
                  const k = iso(ano, mes, i + 1)
                  return (
                    <button key={k} className={'dia' + (k === sel ? ' sel' : '')} onClick={() => setSel(k)}>
                      {dias.has(k) && <i className="marca-dia" />}
                      <b className="num">{String(i + 1).padStart(2, '0')}</b>
                      <small>{SEM[new Date(ano, mes, i + 1).getDay()]}</small>
                    </button>
                  )
                })}
              </div>
            ))}
        </div>
      </header>

      <div className="miolo" style={{ paddingTop: 18 }}>
        {resultado ? (
          <>
            <p className="dica" style={{ textAlign: 'left', marginBottom: 10 }}>
              {resultado.length} {resultado.length === 1 ? 'visita encontrada' : 'visitas encontradas'}
            </p>
            <ul className="lista">
              {resultado.map((v) => (
                <li key={v.id}>
                  <CartaoVisita v={v} nome={d.nomes.get(v.cliente_id) ?? 'Cliente'} local={local(v.propriedade_id)} />
                </li>
              ))}
            </ul>
          </>
        ) : feitas.length + agendadas.length === 0 ? (
          <div className="vazio-agenda">
            <span className="bola">
              <Icone nome="calendario" tam={32} />
            </span>
            <b>Nenhuma visita para o dia selecionado</b>
            <Link to={`/visitas/agendar?data=${sel}`} className="botao medio">
              <Icone nome="calmais" tam={18} /> Agendar visita
            </Link>
          </div>
        ) : (
          <>
            <Link to={`/visitas/agendar?data=${sel}`} className="botao largo medio">
              <Icone nome="calmais" tam={18} /> Agendar visita
            </Link>
            <p className="dica" style={{ margin: '8px 0 14px' }}>
              {sel === hoje ? 'Hoje' : new Date(sel + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {feitas.length} realizada
              {feitas.length === 1 ? '' : 's'}
              {agendadas.length ? ` · ${agendadas.length} agendada${agendadas.length === 1 ? '' : 's'}` : ''}
            </p>
            <ul className="lista">
              {agendadas.map((v) => (
                <li key={'a' + v.id}>
                  <CartaoVisita
                    v={v}
                    agendada
                    nome={d.nomes.get(v.cliente_id) ?? 'Cliente'}
                    local={local(v.propriedade_id)}
                    status={<span className={'chip ' + (sel < hoje ? 'ambar' : 'azul-claro')}>{sel < hoje ? 'Atrasada' : 'Agendada'}</span>}
                  />
                </li>
              ))}
              {feitas.map((v) => (
                <li key={v.id}>
                  <CartaoVisita v={v} nome={d.nomes.get(v.cliente_id) ?? 'Cliente'} local={local(v.propriedade_id)} status={<span className="chip verde">Concluída</span>} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
