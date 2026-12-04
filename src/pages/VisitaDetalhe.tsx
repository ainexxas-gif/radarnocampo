import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, ehAgendada, fotoBlob, getMeta, type Cliente, type Foto, type Propriedade, type Talhao, type Visita } from '../db'
import type { Rascunho } from '../rascunho'
import { useAcesso } from '../acesso'
import { entregarPdf, gerarPdfVisita, podeCompartilharArquivo, type PdfPronto } from '../pdf'
import { supabase } from '../supabase'
import { ChipTipo, Pendente, TopoBranco, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { LinkMapa } from '../components/Mapa'
import { fmtData, fmtDia, fmtHora, hojeLocal, TIPOS_VISITA } from '../util'
import { linhasRelatorio, modelo, type Respostas } from '../relatorios'

type FotoUrl = { foto: Foto; url: string | null }

/** Fotos da visita: miniaturas com hora e local; ao tocar, abre um visor dentro do app. */
function GaleriaVisita({ fotos, local }: { fotos: Foto[]; local?: string }) {
  const [itens, setItens] = useState<FotoUrl[]>([])
  const [aberta, setAberta] = useState<number | null>(null)
  useEffect(() => {
    let vivo = true
    const criadas: string[] = []
    Promise.all(
      fotos.map(async (foto): Promise<FotoUrl> => {
        try {
          const blob = fotoBlob(foto)
          if (blob) {
            const bytes = await blob.arrayBuffer() // confirma que o arquivo está legível
            const u = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))
            criadas.push(u)
            return { foto, url: u }
          }
        } catch {
          /* arquivo perdido neste aparelho: tenta a nuvem */
        }
        if (foto.caminho) {
          const r = await supabase()?.storage.from('fotos').createSignedUrl(foto.caminho, 3600)
          return { foto, url: r?.data?.signedUrl ?? null }
        }
        return { foto, url: null }
      }),
    ).then((x) => vivo && setItens(x))
    return () => {
      vivo = false
      criadas.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [fotos])
  return (
    <>
      <div className="galeria">
        {itens.map(({ foto, url }, i) => (
          <figure className="foto-item" key={foto.id}>
            {url ? (
              <button type="button" className="foto-abrir" onClick={() => setAberta(i)} aria-label="Ver foto">
                <img src={url} alt="" />
              </button>
            ) : (
              <div className="foto-vazia">Foto indisponível neste aparelho</div>
            )}
            <figcaption>
              <Icone nome="relogio" tam={12} /> {quandoFoto(foto)}
              <br />
              <Icone nome="pin" tam={12} /> {coordFoto(foto) ?? 'Sem GPS'}
            </figcaption>
          </figure>
        ))}
      </div>
      {aberta != null && itens[aberta] && <Visor itens={itens} i={aberta} setI={setAberta} local={local} />}
    </>
  )
}

const quandoFoto = (f: Foto) => new Date(f.tirada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const coordFoto = (f: Foto) => (f.lat != null && f.lng != null ? `${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}` : null)

function Visor({ itens, i, setI, local }: { itens: FotoUrl[]; i: number; setI: (n: number | null) => void; local?: string }) {
  const comUrl = itens.map((x, n) => (x.url ? n : -1)).filter((n) => n >= 0)
  const pos = comUrl.indexOf(i)
  const ir = (d: number) => {
    const n = comUrl[pos + d]
    if (n != null) setI(n)
  }
  const [toque, setToque] = useState<number | null>(null)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setI(null)
      if (e.key === 'ArrowRight') ir(1)
      if (e.key === 'ArrowLeft') ir(-1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })
  const { foto, url } = itens[i]
  const coord = coordFoto(foto)
  async function baixar() {
    if (!url) return
    const blob = await (await fetch(url)).blob()
    const nome = `foto-${new Date(foto.tirada_em).toLocaleString('pt-BR').replace(/[/:, ]+/g, '-')}.jpg`
    const arq = new File([blob], nome, { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [arq] })) {
      try {
        await navigator.share({ files: [arq] })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const u = URL.createObjectURL(arq)
    const a = document.createElement('a')
    a.href = u
    a.download = nome
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(u), 30000)
  }
  return (
    <div className="visor" role="dialog" aria-label="Foto" onClick={() => setI(null)}>
      <div className="visor-barra" onClick={(e) => e.stopPropagation()}>
        <span className="visor-conta">
          {pos + 1} de {comUrl.length}
        </span>
        <button type="button" className="visor-btn" onClick={baixar} aria-label="Baixar foto">
          <Icone nome="baixar" tam={20} /> Baixar
        </button>
        <button type="button" className="visor-btn redondo" onClick={() => setI(null)} aria-label="Fechar">
          <Icone nome="fechar" tam={22} />
        </button>
      </div>
      <div
        className="visor-palco"
        onTouchStart={(e) => setToque(e.touches.length === 1 ? e.touches[0].clientX : null)}
        onTouchEnd={(e) => {
          if (toque == null) return
          const dx = e.changedTouches[0].clientX - toque
          if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1)
          setToque(null)
        }}
      >
        {pos > 0 && (
          <button type="button" className="visor-seta esq" aria-label="Foto anterior" onClick={(e) => { e.stopPropagation(); ir(-1) }}>
            <Icone nome="voltar" tam={24} />
          </button>
        )}
        <img src={url!} alt="" onClick={(e) => e.stopPropagation()} />
        {pos < comUrl.length - 1 && (
          <button type="button" className="visor-seta dir" aria-label="Próxima foto" onClick={(e) => { e.stopPropagation(); ir(1) }}>
            <Icone nome="seta" tam={24} />
          </button>
        )}
      </div>
      <div className="visor-info" onClick={(e) => e.stopPropagation()}>
        <b>
          {quandoFoto(foto)}
          {local ? ' · ' + local : ''}
        </b>
        {coord ? (
          <LinkMapa p={{ lat: foto.lat!, lng: foto.lng!, titulo: 'Local da foto', sub: quandoFoto(foto) }} className="link-mapa claro">
            <Icone nome="pin" tam={14} /> {coord} · ver no mapa
          </LinkMapa>
        ) : (
          <span>Sem GPS</span>
        )}
      </div>
    </div>
  )
}

function BotaoPdf({ visitaId }: { visitaId: string }) {
  const acesso = useAcesso()
  const [estado, setEstado] = useState<'parado' | 'gerando' | 'erro'>('parado')
  const [pdf, setPdf] = useState<PdfPronto | null>(null)
  const compartilha = podeCompartilharArquivo()
  async function gerar() {
    setEstado('gerando')
    try {
      const consultor = (await getMeta<string>('nome_usuario')) ?? ''
      setPdf(await gerarPdfVisita(visitaId, { consultor, empresa: acesso?.empresa }))
      setEstado('parado')
    } catch {
      setEstado('erro')
    }
  }
  if (pdf)
    return (
      <div className="pdf-pronto">
        <div className="pdf-nome">
          <span className="pdf-ico">PDF</span>
          <div>
            <b>{pdf.nome}</b>
            <small>Pronto para mandar ao cliente</small>
          </div>
        </div>
        <div className="linha">
          {compartilha && (
            <button type="button" className="botao sinal largo" onClick={() => entregarPdf(pdf, 'compartilhar')}>
              <Icone nome="whats" tam={18} /> Enviar
            </button>
          )}
          <button type="button" className={'botao largo ' + (compartilha ? 'claro' : 'sinal')} onClick={() => entregarPdf(pdf, 'baixar')}>
            <Icone nome="baixo" tam={18} /> Baixar
          </button>
        </div>
      </div>
    )
  return (
    <>
      <button type="button" className="botao largo" onClick={gerar} disabled={estado === 'gerando'}>
        <Icone nome="relatorio" tam={20} /> {estado === 'gerando' ? 'Montando o PDF…' : 'Gerar PDF da visita'}
      </button>
      {estado === 'erro' && <p className="aviso erro">Não deu para gerar o PDF. Tente de novo.</p>}
    </>
  )
}

/** Visita planejada: resumo do que foi agendado e o botão que começa o relatório (check-in automático). */
function VisitaAgendada({ v, cliente, prop, talhao }: { v: Visita; cliente?: Cliente; prop?: Propriedade; talhao?: Talhao }) {
  const nav = useNavigate()
  const outro = useLiveQuery(async () => {
    const r = (await db.meta.get('rascunho_visita'))?.valor as Rascunho | undefined
    return r && r.visitaId !== v.id ? r : null
  }, [v.id])
  const mod = v.tipo === 'tecnica' ? modelo(v.assunto) : undefined
  const quando = new Date(v.data_hora)
  const hoje = hojeLocal()
  const dia = hojeLocal(quando)
  const atrasada = dia < hoje
  const rotuloDia = dia === hoje ? 'Hoje' : atrasada ? 'Atrasada' : quando.toLocaleDateString('pt-BR', { weekday: 'long' })
  const local = prop ? `${prop.nome}${talhao ? ' · ' + talhao.nome : ' · propriedade inteira'}` : null
  const linhas: [string, React.ReactNode][] = [
    ['Cliente', cliente && <Link to={`/clientes/${cliente.id}`}>{cliente.nome}</Link>],
    ['Telefone', cliente?.telefone && <a href={`tel:${cliente.telefone.replace(/\D/g, '')}`}>{cliente.telefone}</a>],
    ['Local', local],
    ['Cidade', [prop?.municipio, prop?.uf].filter(Boolean).join(' - ') || null],
    ['Tipo', v.tipo === 'tecnica' ? 'Visita técnica' : `Visita de ${TIPOS_VISITA[v.tipo].toLowerCase()}`],
    ['Assunto do relatório', v.tipo === 'tecnica' ? mod?.nome ?? 'Outro assunto' : null],
    ['Data e hora prevista', `${quando.toLocaleDateString('pt-BR')} às ${fmtHora(v.data_hora)}`],
    ['Observação', v.nota_agenda],
  ]
  return (
    <>
      <TopoBranco titulo={cliente?.nome ?? 'Visita'} sub="Visita agendada" voltar="/visitas" seta />
      <div className="miolo form pilha">
        <div className="cv-chips">
          <ChipTipo tipo={v.tipo} assunto={v.assunto} />
          <span className={'chip ' + (atrasada ? 'ambar' : dia === hoje ? 'verde' : 'neutro')}>{rotuloDia}</span>
          <Pendente sync={v._sync} />
        </div>
        <div className="resumo">
          {linhas
            .filter(([, x]) => x)
            .map(([k, x]) => (
              <div key={k}>
                <small>{k}</small>
                <b className={k === 'Observação' ? 'largo' : ''}>{x}</b>
              </div>
            ))}
        </div>
        {prop?.lat != null && prop.lng != null && (
          <LinkMapa className="botao largo claro" p={{ lat: prop.lat, lng: prop.lng, titulo: prop.nome, sub: [prop.municipio, prop.uf].filter(Boolean).join(' - ') }}>
            <Icone nome="pin" tam={18} /> Ver a propriedade no mapa
          </LinkMapa>
        )}
        {outro && (
          <p className="alerta">
            Você tem um relatório pendente de outra visita. Ao iniciar este, o outro é descartado.{' '}
            <Link to="/visitas/nova">Terminar o outro primeiro</Link>
          </p>
        )}
        <div className="checkin-aviso">
          <Icone nome="mira" tam={18} />
          <span>Ao tocar em Iniciar relatório, o app faz o check-in com a sua localização. Ao salvar, faz o check-out.</span>
        </div>
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <Link to={`/visitas/${v.id}/agendamento`} className="botao largo claro">
            <Icone nome="editar" tam={18} /> Remarcar ou editar
          </Link>
          <button type="button" className="botao largo sinal" onClick={() => nav(`/visitas/${v.id}/executar`)}>
            <Icone nome="relatorio" tam={20} /> Iniciar relatório
          </button>
        </div>
      </div>
    </>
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

  if (ehAgendada(v)) return <VisitaAgendada v={v} cliente={d.cliente} prop={d.prop} talhao={d.talhao} />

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
        <LinkMapa p={{ lat: v.checkin_lat, lng: v.checkin_lng!, titulo: 'Check-in', sub: v.checkin_em ? fmtHora(v.checkin_em) : undefined }}>
          {v.checkin_em ? fmtHora(v.checkin_em) + ' · ' : ''}ver no mapa · precisão de {v.checkin_precisao_m} m
        </LinkMapa>
      ),
    ],
    [
      'Check-out',
      v.checkout_em &&
        (v.checkout_lat != null ? (
          <LinkMapa p={{ lat: v.checkout_lat, lng: v.checkout_lng!, titulo: 'Check-out', sub: fmtHora(v.checkout_em) }}>
            {fmtHora(v.checkout_em)} · ver no mapa
          </LinkMapa>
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
            <GaleriaVisita fotos={d.fotos} local={d.talhao?.nome ?? d.prop?.nome} />
          </>
        )}
        <BotaoPdf visitaId={v.id} />
        <a className="botao whats largo" href={linkWhats} target="_blank" rel="noreferrer">
          <Icone nome="whats" tam={20} /> Enviar resumo por WhatsApp
        </a>
        <Link to={`/visitas/${v.id}/editar`} className="botao claro largo">
          <Icone nome="editar" tam={18} /> Editar visita
        </Link>

      </div>
    </>
  )
}
