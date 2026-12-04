import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { supabase } from '../supabase'
import { Cabecalho, ChipTipo, Info, Pendente, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { fmtData, fmtDia, TIPOS_VISITA } from '../util'

function FotoVisita({ blob, caminho }: { blob?: Blob; caminho: string | null }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (blob) {
      const u = URL.createObjectURL(blob)
      setUrl(u)
      return () => URL.revokeObjectURL(u)
    }
    if (caminho) {
      supabase()
        ?.storage.from('fotos')
        .createSignedUrl(caminho, 3600)
        .then(({ data }) => setUrl(data?.signedUrl ?? null))
    }
  }, [blob, caminho])
  if (!url) return <div className="foto-vazia">foto</div>
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt="" />
    </a>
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
  if (!v || v.deleted_at) return <div className="pagina"><Vazio>Visita não encontrada.</Vazio></div>

  const resumo = [
    `*Visita ${TIPOS_VISITA[v.tipo].toLowerCase()}* – ${fmtData(v.data_hora)}`,
    d.cliente && `Cliente: ${d.cliente.nome}`,
    d.prop && `Propriedade: ${d.prop.nome}`,
    d.talhao && `Talhão: ${d.talhao.nome}${d.talhao.cultura ? ' (' + d.talhao.cultura + ')' : ''}`,
    v.estadio && `Estádio: ${v.estadio}`,
    v.observacoes && `\n*Observações*\n${v.observacoes}`,
    v.recomendacoes && `\n*Recomendações*\n${v.recomendacoes}`,
    v.proxima_visita && `\nPróxima visita: ${fmtDia(v.proxima_visita)}`,
  ]
    .filter(Boolean)
    .join('\n')
  const fone = d.cliente?.telefone?.replace(/\D/g, '')
  const linkWhats = `https://wa.me/${fone ? '55' + fone : ''}?text=${encodeURIComponent(resumo)}`

  return (
    <div className="pagina">
      <Cabecalho
        titulo=""
        voltar={`/clientes/${v.cliente_id}`}
        acao={
          <Link to={`/visitas/${v.id}/editar`} className="botao pequeno contorno">
            <Icone nome="editar" tam={16} /> Editar
          </Link>
        }
      />
      <div className="cartao">
        <div>
          <ChipTipo tipo={v.tipo} /> <Pendente sync={v._sync} />
          <h1 style={{ margin: '8px 0 2px', fontSize: 22, lineHeight: 1.15, overflowWrap: 'anywhere' }}>
            {d.cliente ? <Link to={`/clientes/${d.cliente.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{d.cliente.nome}</Link> : 'Cliente'}
          </h1>
          <small style={{ color: 'var(--suave)' }}>
            {fmtData(v.data_hora)}
            {d.prop && <> · {d.prop.nome}</>}
            {d.talhao && <> · {d.talhao.nome}{d.talhao.cultura ? ` (${d.talhao.cultura})` : ''}</>}
          </small>
        </div>
        <div className="info-grade">
          <Info rotulo="Estádio" valor={v.estadio} />
          <Info rotulo="Próxima visita" valor={fmtDia(v.proxima_visita)} />
          <Info
            rotulo="Check-in"
            valor={
              v.checkin_lat != null && (
                <a href={`https://www.google.com/maps?q=${v.checkin_lat},${v.checkin_lng}`} target="_blank" rel="noreferrer">
                  Ver no mapa (±{v.checkin_precisao_m} m)
                </a>
              )
            }
          />
          <Info rotulo="Valor estimado" valor={v.valor_estimado != null ? v.valor_estimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null} />
          <Info rotulo="Observações de campo" valor={v.observacoes && <p className="pre">{v.observacoes}</p>} largo />
          <Info rotulo="Recomendações" valor={v.recomendacoes && <p className="pre">{v.recomendacoes}</p>} largo />
          <Info rotulo="Produtos de interesse" valor={v.produtos_interesse} largo />
        </div>
      </div>
      {d.fotos.length > 0 && (
        <>
          <h2>Fotos ({d.fotos.length})</h2>
          <div className="galeria">
            {d.fotos.map((f) => (
              <FotoVisita key={f.id} blob={f.blob} caminho={f.caminho} />
            ))}
          </div>
        </>
      )}
      <a className="botao grande whats" href={linkWhats} target="_blank" rel="noreferrer">
        <Icone nome="whats" tam={20} /> Enviar resumo por WhatsApp
      </a>
      <p className="dica">O relatório em PDF com sua marca chega na próxima etapa, junto com as recomendações de calagem e adubação.</p>
    </div>
  )
}
