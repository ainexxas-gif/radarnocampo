import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, fotoBlob, type Foto } from '../db'
import { supabase } from '../supabase'
import { ChipTipo, Pendente, TopoBranco, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { fmtData, fmtDia, fmtHora, TIPOS_VISITA } from '../util'
import { linhasRelatorio, modelo, type Respostas } from '../relatorios'

function FotoVisita({ foto, local }: { foto: Foto; local?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aberta, setAberta] = useState(false)
  const [usarNuvem, setUsarNuvem] = useState(false)
  useEffect(() => {
    const blob = usarNuvem ? undefined : fotoBlob(foto)
    if (blob) {
      const u = URL.createObjectURL(blob)
      setUrl(u)
      return () => URL.revokeObjectURL(u)
    }
    if (foto.caminho) {
      supabase()
        ?.storage.from('fotos')
        .createSignedUrl(foto.caminho, 3600)
        .then(({ data }) => setUrl(data?.signedUrl ?? null))
    } else setUrl(null)
  }, [foto, usarNuvem])
  const quando = new Date(foto.tirada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const coord = foto.lat != null && foto.lng != null ? `${foto.lat.toFixed(5)}, ${foto.lng.toFixed(5)}` : null
  return (
    <figure className="foto-item">
      {url ? (
        <button type="button" className="foto-abrir" onClick={() => setAberta(true)} aria-label="Ver foto">
          <img src={url} alt="" onError={() => (!usarNuvem && foto.caminho ? setUsarNuvem(true) : setUrl(null))} />
        </button>
      ) : (
        <div className="foto-vazia">Foto indisponível neste aparelho</div>
      )}
      <figcaption>
        <Icone nome="relogio" tam={12} /> {quando}
        <br />
        <Icone nome="pin" tam={12} /> {coord ?? 'Sem GPS'}
      </figcaption>
      {aberta && url && (
        <div className="visor" role="dialog" aria-label="Foto" onClick={() => setAberta(false)}>
          <button type="button" className="visor-fechar" aria-label="Fechar">
            <Icone nome="fechar" tam={22} />
          </button>
          <img src={url} alt="" />
          <div className="visor-info" onClick={(e) => e.stopPropagation()}>
            <b>{quando}{local ? ' · ' + local : ''}</b>
            {coord ? (
              <a href={`https://maps.google.com/?q=${foto.lat},${foto.lng}`} target="_blank" rel="noreferrer">
                <Icone nome="pin" tam={14} /> {coord} · abrir no mapa
              </a>
            ) : (
              <span>Sem GPS</span>
            )}
          </div>
        </div>
      )}
    </figure>
  )
}

export default function VisitaDetalhe() {
  const { id } = useParams()
  const d = useLiveQuery(async () => {
    const v = await db.visitas.get(id!)
    if (!v) return { v }
    const [cliente, prop, talhao, fotos] = await Promise.all([
      db.clientes.get(v.cliente_id),
      v.propriedade_id ? db.propriedades.get(v.propriedade_id) : undefined,
      v.talhao_id ? db.talhoes.get(v.talhao_id) : undefined,
      db.fotos.where('visita_id').equals(v.id).toArray(),
    ])
    return { v, cliente, prop, talhao, fotos: ativos(fotos) }
  }, [id])
  if (!d) return null
  const v = d.v
  if (!v || v.deleted_at)
    return (
      <div className="miolo form">
        <Vazio>Visita não encontrada.</Vazio>
      </div>
    )

  const mod = v.tipo === 'tecnica' ? modelo(v.assunto) : undefined
  const rel = mod ? linhasRelatorio(mod, (v.respostas as Respostas) ?? {}) : []
  const resumo = [
    `*${mod ? mod.nome : 'Visita ' + TIPOS_VISITA[v.tipo].toLowerCase()}* · ${fmtData(v.data_hora)}`,
    d.cliente && `Cliente: ${d.cliente.nome}`,
    d.prop && `Propriedade: ${d.prop.nome}`,
    d.talhao && `Talhão: ${d.talhao.nome}${d.talhao.cultura ? ' (' + d.talhao.cultura + ')' : ''}`,
    v.estadio && `Estádio: ${v.estadio}`,
    rel.length > 0 && '\n' + rel.map(([k, x]) => `${k}: ${x}`).join('\n'),
    v.observacoes && `\n*${mod ? 'Complemento' : 'Observações'}*\n${v.observacoes}`,
    v.recomendacoes && `\n*Recomendações*\n${v.recomendacoes}`,
    v.proxima_visita && `\nPróxima visita: ${fmtDia(v.proxima_visita)}`,
  ]
    .filter(Boolean)
    .join('\n')
  const fone = d.cliente?.telefone?.replace(/\D/g, '')
  const linkWhats = `https://wa.me/${fone ? '55' + fone : ''}?text=${encodeURIComponent(resumo)}`

  const linhas: [string, React.ReactNode][] = [
    ['Propriedade', d.prop && <Link to={`/propriedades/${d.prop.id}`}>{d.prop.nome}</Link>],
    ['Talhão', d.talhao && `${d.talhao.nome}${d.talhao.cultura ? ' · ' + d.talhao.cultura : ''}`],
    ['Assunto', mod?.nome],
    ['Data e hora', fmtData(v.data_hora)],
    [
      'Check-in',
      v.checkin_lat != null && (
        <a href={`https://www.google.com/maps?q=${v.checkin_lat},${v.checkin_lng}`} target="_blank" rel="noreferrer">
          {v.checkin_em ? fmtHora(v.checkin_em) + ' · ' : ''}ver no mapa · precisão de {v.checkin_precisao_m} m
        </a>
      ),
    ],
    [
      'Check-out',
      v.checkout_em &&
        (v.checkout_lat != null ? (
          <a href={`https://www.google.com/maps?q=${v.checkout_lat},${v.checkout_lng}`} target="_blank" rel="noreferrer">
            {fmtHora(v.checkout_em)} · ver no mapa
          </a>
        ) : (
          `${fmtHora(v.checkout_em)} · sem GPS`
        )),
    ],
    [
      'Tempo na visita',
      v.checkin_em && v.checkout_em ? `${Math.max(1, Math.round((new Date(v.checkout_em).getTime() - new Date(v.checkin_em).getTime()) / 60000))} min` : null,
    ],
    ...rel,
    ['Estádio da cultura', v.estadio],
    [mod ? 'Complemento' : 'Observações de campo', v.observacoes],
    ['Recomendações', v.recomendacoes],
    ['Produtos de interesse', v.produtos_interesse],
    ['Valor estimado', v.valor_estimado != null ? v.valor_estimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null],
    ['Próxima visita', v.proxima_visita ? fmtDia(v.proxima_visita) : null],
  ]

  return (
    <>
      <TopoBranco titulo={d.cliente?.nome ?? 'Visita'} sub={v.tipo === 'tecnica' ? 'Visita técnica' : `Visita de ${TIPOS_VISITA[v.tipo].toLowerCase()}`} voltar={`/clientes/${v.cliente_id}`} seta />
      <div className="miolo form pilha">
        <div className="cv-chips">
          <ChipTipo tipo={v.tipo} assunto={v.assunto} />
          <span className="chip verde">Concluída</span>
          <Pendente sync={v._sync} />
        </div>
        <div className="resumo">
          {linhas
            .filter(([, x]) => x)
            .map(([k, x]) => (
              <div key={k}>
                <small>{k}</small>
                <b className={/Observ|Recom|Complemento/.test(k) || (typeof x === 'string' && x.length > 40) ? 'largo' : ''}>{x}</b>
              </div>
            ))}
        </div>
        {d.fotos.length > 0 && (
          <>
            <div className="secao" style={{ marginTop: 8 }}>
              <h2>Fotos</h2>
            </div>
            <div className="galeria">
              {d.fotos.map((f) => (
                <FotoVisita key={f.id} foto={f} local={d.talhao?.nome ?? d.prop?.nome} />
              ))}
            </div>
          </>
        )}
        <a className="botao whats largo" href={linkWhats} target="_blank" rel="noreferrer">
          <Icone nome="whats" tam={20} /> Enviar resumo por WhatsApp
        </a>
        <Link to={`/visitas/${v.id}/editar`} className="botao claro largo">
          <Icone nome="editar" tam={18} /> Editar visita
        </Link>
        <p className="dica">O relatório em PDF com a sua marca chega junto com as recomendações de calagem e adubação.</p>
      </div>
    </>
  )
}
