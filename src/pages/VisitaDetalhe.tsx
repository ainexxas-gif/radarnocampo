import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db } from '../db'
import { supabase } from '../supabase'
import { Cabecalho, Info, Pendente, Vazio } from '../components/ui'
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
  if (!v || v.deleted_at) return <Vazio>Visita não encontrada.</Vazio>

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
        titulo={`Visita ${TIPOS_VISITA[v.tipo].toLowerCase()}`}
        voltar={`/clientes/${v.cliente_id}`}
        acao={
          <Link to={`/visitas/${v.id}/editar`} className="botao pequeno claro">
            Editar
          </Link>
        }
      />
      <div className="cartao">
        <Info rotulo="Cliente" valor={d.cliente && <Link to={`/clientes/${d.cliente.id}`}>{d.cliente.nome}</Link>} />
        <Info rotulo="Propriedade" valor={d.prop && <Link to={`/propriedades/${d.prop.id}`}>{d.prop.nome}</Link>} />
        <Info rotulo="Talhão" valor={d.talhao && `${d.talhao.nome}${d.talhao.cultura ? ' · ' + d.talhao.cultura : ''}`} />
        <Info rotulo="Data" valor={fmtData(v.data_hora)} />
        <Info
          rotulo="Check-in"
          valor={
            v.checkin_lat != null && (
              <a href={`https://www.google.com/maps?q=${v.checkin_lat},${v.checkin_lng}`} target="_blank" rel="noreferrer">
                {v.checkin_lat.toFixed(5)}, {v.checkin_lng?.toFixed(5)} (±{v.checkin_precisao_m} m)
              </a>
            )
          }
        />
        <Info rotulo="Estádio" valor={v.estadio} />
        <Info rotulo="Observações" valor={v.observacoes && <p className="pre">{v.observacoes}</p>} />
        <Info rotulo="Recomendações" valor={v.recomendacoes && <p className="pre">{v.recomendacoes}</p>} />
        <Info rotulo="Produtos de interesse" valor={v.produtos_interesse} />
        <Info rotulo="Valor estimado" valor={v.valor_estimado != null ? v.valor_estimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null} />
        <Info rotulo="Próxima visita" valor={fmtDia(v.proxima_visita)} />
        <Pendente sync={v._sync} />
      </div>
      {d.fotos.length > 0 && (
        <>
          <h2>Fotos</h2>
          <div className="galeria">
            {d.fotos.map((f) => (
              <FotoVisita key={f.id} blob={f.blob} caminho={f.caminho} />
            ))}
          </div>
        </>
      )}
      <a className="botao grande whats" href={linkWhats} target="_blank" rel="noreferrer">
        Enviar resumo por WhatsApp
      </a>
      <p className="dica">O relatório em PDF com sua marca entra na próxima etapa, junto com as recomendações de calagem e adubação.</p>
    </div>
  )
}
