import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada } from '../db'
import { Esqueleto, TopoBranco, Vazio, Pendente } from '../components/ui'
import { Icone } from '../components/Icone'
import { modelo } from '../relatorios'
import { TIPOS_VISITA } from '../util'

const horaBr = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const mesBr = (iso: string) => {
  const s = new Date(iso).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Histórico completo de visitas (de uma propriedade ou de um cliente), em lista compacta por mês. */
export default function HistoricoVisitas({ de }: { de: 'propriedade' | 'cliente' }) {
  const { id } = useParams()
  const [fProp, setFProp] = useState('')
  const [fTal, setFTal] = useState('')
  const d = useLiveQuery(async () => {
    if (de === 'propriedade') {
      const p = await db.propriedades.get(id!)
      const visitas = ativos(await db.visitas.where('propriedade_id').equals(id!).toArray())
      return { nome: p?.nome, voltar: `/propriedades/${id}`, props: p ? [p] : [], visitas }
    }
    const c = await db.clientes.get(id!)
    const props = ativos(await db.propriedades.where('cliente_id').equals(id!).toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const visitas = ativos(await db.visitas.where('cliente_id').equals(id!).toArray())
    return { nome: c?.nome, voltar: `/clientes/${id}`, props, visitas }
  }, [id, de])
  const talhoes = useLiveQuery(async () => ativos(await db.talhoes.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })), [])
  if (!d || !talhoes) return <Esqueleto />
  if (!d.nome) return <div className="miolo form"><Vazio>Não encontrado.</Vazio></div>

  const visitas = [...d.visitas].sort((a, b) => b.data_hora.localeCompare(a.data_hora))
  const propAtual = de === 'propriedade' ? d.props[0]?.id ?? '' : fProp
  const talhoesProp = propAtual ? talhoes.filter((t) => t.propriedade_id === propAtual) : []
  const naProp = visitas.filter((v) => !propAtual || v.propriedade_id === propAtual)
  const conta = (t: string) => naProp.filter((v) => (t === 'inteira' ? !v.talhao_id : v.talhao_id === t)).length
  const lista = naProp.filter((v) => !fTal || (fTal === 'inteira' ? !v.talhao_id : v.talhao_id === fTal))
  const meses: { mes: string; itens: typeof lista }[] = []
  for (const v of lista) {
    const m = mesBr(v.data_hora)
    if (meses.at(-1)?.mes !== m) meses.push({ mes: m, itens: [] })
    meses.at(-1)!.itens.push(v)
  }
  const nomeProp = (pid?: string | null) => d.props.find((p) => p.id === pid)?.nome

  return (
    <>
      <TopoBranco titulo="Histórico de visitas" sub={`${d.nome} · ${visitas.length} ${visitas.length === 1 ? 'visita' : 'visitas'}`} voltar={d.voltar} seta />
      <div className="miolo pilha" style={{ paddingTop: 12 }}>
        {de === 'cliente' && d.props.length > 1 && (
          <div className="pilulas rolar">
            <button type="button" className={!fProp ? 'on' : ''} onClick={() => { setFProp(''); setFTal('') }}>Todas · {visitas.length}</button>
            {d.props.map((p) => (
              <button type="button" key={p.id} className={fProp === p.id ? 'on' : ''} onClick={() => { setFProp(p.id); setFTal('') }}>
                {p.nome} · {visitas.filter((v) => v.propriedade_id === p.id).length}
              </button>
            ))}
          </div>
        )}
        {talhoesProp.length > 0 && naProp.length > 0 && (
          <div className="pilulas rolar">
            <button type="button" className={!fTal ? 'on' : ''} onClick={() => setFTal('')}>Todos os talhões · {naProp.length}</button>
            <button type="button" className={fTal === 'inteira' ? 'on' : ''} onClick={() => setFTal('inteira')}>Propriedade inteira · {conta('inteira')}</button>
            {talhoesProp.map((t) => (
              <button type="button" key={t.id} className={fTal === t.id ? 'on' : ''} onClick={() => setFTal(t.id)}>{t.nome} · {conta(t.id)}</button>
            ))}
          </div>
        )}
        {lista.length === 0 && <Vazio>{visitas.length ? 'Nenhuma visita neste filtro.' : 'Nenhuma visita registrada ainda.'}</Vazio>}
        {meses.map((g) => (
          <section key={g.mes} className="hist-mes">
            <h3>{g.mes}</h3>
            <div className="pilha">
              {g.itens.map((v) => {
                const ag = ehAgendada(v)
                const titulo = modelo(v.assunto)?.nome ?? TIPOS_VISITA[v.tipo as keyof typeof TIPOS_VISITA] ?? 'Visita'
                const tal = v.talhao_id ? (talhoes.find((t) => t.id === v.talhao_id)?.nome ?? 'Talhão') : 'Propriedade inteira'
                const onde = de === 'cliente' && nomeProp(v.propriedade_id) ? `${nomeProp(v.propriedade_id)} · ${tal}` : tal
                return (
                  <Link key={v.id} to={ag ? `/visitas/${v.id}/agendamento` : `/visitas/${v.id}`} className="analise-item hist-item">
                    <span className="hist-dia num">
                      <b>{new Date(v.data_hora).getDate()}</b>
                      <small>{new Date(v.data_hora).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</small>
                    </span>
                    <div>
                      <b>{titulo}</b>
                      <small className="num">{onde} · {horaBr(v.data_hora)}{ag ? ' · agendada' : ''}</small>
                    </div>
                    {!ag && <Pendente sync={v._sync} />}
                    <Icone nome="seta" tam={18} />
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
