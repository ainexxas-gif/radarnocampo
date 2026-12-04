import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir } from '../db'
import { BotaoConfirmar, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { texturaCultura } from '../texturas'

export default function PropriedadeDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const d = useLiveQuery(async () => {
    const p = await db.propriedades.get(id!)
    const cliente = p ? await db.clientes.get(p.cliente_id) : undefined
    const talhoes = ativos(await db.talhoes.where('propriedade_id').equals(id!).toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    const nVisitas = (await db.visitas.where('propriedade_id').equals(id!).toArray()).filter((v) => !v.deleted_at).length
    return { p, cliente, talhoes, nVisitas }
  }, [id])
  if (!d) return null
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
            <Link to={`/clientes/${p.cliente_id}`} className="btn-redondo" aria-label="Voltar">
              <Icone nome="voltar" tam={20} />
            </Link>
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
                {d.cliente?.nome}
                {(p.municipio || p.uf) && ` · ${[p.municipio, p.uf].filter(Boolean).join(' - ')}`}
              </p>
            </div>
          </div>
          <div className="acoes-ceu">
            <Link to={`/visitas/nova?cliente=${p.cliente_id}&propriedade=${p.id}`} className="botao medio verde">
              <Icone nome="calmais" tam={18} /> Nova visita
            </Link>
            {p.lat != null && p.lng != null && (
              <a className="botao medio vidro" href={`https://www.google.com/maps?q=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
                <Icone nome="pin" tam={18} /> Ver no mapa
              </a>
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
          <Vazio>Cadastre os talhões para registrar visitas e recomendações por área.</Vazio>
        ) : (
          <div className="pilha">
            {d.talhoes.map((t) => (
              <Link key={t.id} to={`/talhoes/${t.id}/editar`} className="talhao" style={{ ['--tex' as string]: texturaCultura(t.cultura), minHeight: 0 }}>
                <div className="vidro">
                  <b>{t.nome}</b>
                  <div className="cv-chips">
                    {t.cultura && <span className="chip azul-claro">{t.cultura}</span>}
                    {t.safra && <span className="cv-linha">Safra {t.safra}</span>}
                    <Pendente sync={t._sync} />
                  </div>
                  <span className="cv-linha num">
                    <Icone nome="regua" tam={13} /> <span>{t.area_ha ? `${t.area_ha.toLocaleString('pt-BR')} ha` : 'Área a medir'}</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
        <div style={{ marginTop: 24 }}>
          <BotaoConfirmar rotulo="Excluir propriedade" confirmar="Toque de novo para excluir" onConfirmar={async () => {
            await excluir('propriedades', p.id)
            nav(`/clientes/${p.cliente_id}`, { replace: true })
          }} />
        </div>
      </div>
    </>
  )
}
