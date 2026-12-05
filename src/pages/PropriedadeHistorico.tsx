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

/** Histórico completo de visitas de uma propriedade, em lista compacta por mês. */
export default function PropriedadeHistorico() {
  const { id } = useParams()
  const [fTal, setFTal] = useState('')
  const d = useLiveQuery(async () => {
    const p = await db.propriedades.get(id!)
    const talhoes = ativos(await db.talhoes.where('propriedade_id').equals(id!).toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    const visitas = ativos(await db.visitas.where('propriedade_id').equals(id!).toArray()).sort((a, b) => b.data_hora.localeCompare(a.data_hora))
    return { p, talhoes, visitas }
  }, [id])
  if (!d) return <Esqueleto />
  if (!d.p) return <div className="miolo form"><Vazio>Propriedade não encontrada.</Vazio></div>

  const conta = (t: string) => d.visitas.filter((v) => (t === 'inteira' ? !v.talhao_id : v.talhao_id === t)).length
  const lista = d.visitas.filter((v) => !fTal || (fTal === 'inteira' ? !v.talhao_id : v.talhao_id === fTal))
  const meses: { mes: string; itens: typeof lista }[] = []
  for (const v of lista) {
    const m = mesBr(v.data_hora)
    if (meses.at(-1)?.mes !== m) meses.push({ mes: m, itens: [] })
    meses.at(-1)!.itens.push(v)
  }

  return (
    <>
      <TopoBranco titulo="Histórico de visitas" sub={`${d.p.nome} · ${d.visitas.length} ${d.visitas.length === 1 ? 'visita' : 'visitas'}`} voltar={`/propriedades/${d.p.id}`} seta />
      <div className="miolo pilha" style={{ paddingTop: 12 }}>
        {d.talhoes.length > 0 && d.visitas.length > 0 && (
          <div className="pilulas rolar">
            <button type="button" className={!fTal ? 'on' : ''} onClick={() => setFTal('')}>Todas · {d.visitas.length}</button>
            <button type="button" className={fTal === 'inteira' ? 'on' : ''} onClick={() => setFTal('inteira')}>Propriedade inteira · {conta('inteira')}</button>
            {d.talhoes.map((t) => (
              <button type="button" key={t.id} className={fTal === t.id ? 'on' : ''} onClick={() => setFTal(t.id)}>{t.nome} · {conta(t.id)}</button>
            ))}
          </div>
        )}
        {lista.length === 0 && <Vazio>Nenhuma visita {fTal ? 'neste filtro' : 'nesta área ainda'}.</Vazio>}
        {meses.map((g) => (
          <section key={g.mes} className="hist-mes">
            <h3>{g.mes}</h3>
            <div className="pilha">
              {g.itens.map((v) => {
                const ag = ehAgendada(v)
                const titulo = modelo(v.assunto)?.nome ?? TIPOS_VISITA[v.tipo as keyof typeof TIPOS_VISITA] ?? 'Visita'
                const onde = v.talhao_id ? (d.talhoes.find((t) => t.id === v.talhao_id)?.nome ?? 'Talhão') : 'Propriedade inteira'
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

