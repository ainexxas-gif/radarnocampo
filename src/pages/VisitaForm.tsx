import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, salvar, novoId, type Foto, type TipoVisita, type Visita, type CategoriaProduto } from '../db'
import { excluirComDesfazer, useFecharNoVoltar } from '../avisos'
import { BotaoConfirmar, Campo, Complemento, Escolha, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { FormRelatorio } from '../components/FormRelatorio'
import { texturaCultura } from '../texturas'
import { faltando, linhasRelatorio, MODELOS, modelo, type Produto, type Respostas } from '../relatorios'
import { apagarRascunho, guardarRascunho, lerRascunho, type Rascunho } from '../rascunho'
import { Visor } from './VisitaDetalhe'
import { comprimirImagem, distanciaKm, fmtHora, num, pegarGps, textoCarimbo, TIPOS_VISITA, txt } from '../util'

function agoraLocal() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

type FotoNova = { id: string; blob: Blob; dados: ArrayBuffer; url: string; lat: number | null; lng: number | null; tirada_em: string }
type Checkin = { lat: number; lng: number; precisao: number; em: string }

const ESTADIOS = ['VE', 'VC', 'V1', 'V2', 'V3', 'V4', 'V6', 'V8', 'Vn', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'Perfilhamento', 'Florescimento', 'Enchimento de grãos', 'Maturação', 'Colheita']
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function VisitaForm({ executar = false }: { executar?: boolean }) {
  const params = useParams()
  // executar: preenchendo o relatório de uma visita agendada (conta como visita nova para rascunho e check-out)
  const id = executar ? undefined : params.id
  const agendadaId = executar ? params.id : undefined
  const [qs] = useSearchParams()
  const { concluir, voltar } = useVoltar()
  const [etapa, setEtapa] = useState<'form' | 'resumo'>('form')
  const [f, setF] = useState({
    cliente_id: qs.get('cliente') ?? '',
    propriedade_id: qs.get('propriedade') ?? '',
    talhao_id: qs.get('talhao') ?? '',
    tipo: 'tecnica' as TipoVisita,
    assunto: '',
    data_hora: agoraLocal(),
    estadio: '',
    observacoes: '',
    recomendacoes: '',
    produtos_interesse: '',
    valor_estimado: '',
    proxima_visita: '',
  })
  const [respostas, setRespostas] = useState<Respostas>({})
  const [checkin, setCheckin] = useState<Checkin | null>(null)
  const [gpsMsg, setGpsMsg] = useState('')
  const [fotos, setFotos] = useState<FotoNova[]>([])
  const [fotoAberta, setFotoAberta] = useState<number | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [retomado, setRetomado] = useState(false)
  const [sairAberto, setSairAberto] = useState(false)
  useFecharNoVoltar(sairAberto, () => setSairAberto(false))
  const [pronto, setPronto] = useState(!!id)
  const visitaIdNova = useRef(agendadaId ?? novoId())
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  const base = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const props = ativos(await db.propriedades.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const talhoes = ativos(await db.talhoes.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    // Produtos já usados em relatórios, para sugerir enquanto digita
    const usados = new Set<string>()
    ;(await db.visitas.toArray()).forEach((v) => (Object.values(v.respostas ?? {}) as unknown[]).forEach((x) => Array.isArray(x) && x.forEach((p) => (p as Produto)?.produto && usados.add((p as Produto).produto))))
    const cadastro: Partial<Record<CategoriaProduto, string[]>> = {}
    ativos(await db.produtos.toArray()).forEach((p) => (cadastro[p.categoria] ??= []).push(p.nome))
    Object.values(cadastro).forEach((l) => l!.sort((a, b) => a.localeCompare(b, 'pt-BR')))
    ;['herbicida', 'inseticida', 'fungicida', 'foliar'].forEach((k) => (cadastro[k as CategoriaProduto] ?? []).forEach((n) => usados.add(n)))
    return { clientes, props, talhoes, usados: [...usados].sort(), cadastro }
  }, [])
  const clientes = base?.clientes
  const props = base?.props
  const talhoes = base?.talhoes.filter((t) => t.propriedade_id === f.propriedade_id)

  // Edição: carrega a visita salva
  useEffect(() => {
    if (!id) return
    db.visitas.get(id).then((v) => {
      if (!v) return
      const d = new Date(v.data_hora)
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
      setF({
        cliente_id: v.cliente_id,
        propriedade_id: v.propriedade_id ?? '',
        talhao_id: v.talhao_id ?? '',
        tipo: v.tipo,
        assunto: v.assunto ?? '',
        data_hora: d.toISOString().slice(0, 16),
        estadio: v.estadio ?? '',
        observacoes: v.observacoes ?? '',
        recomendacoes: v.recomendacoes ?? '',
        produtos_interesse: v.produtos_interesse ?? '',
        valor_estimado: v.valor_estimado?.toString() ?? '',
        proxima_visita: v.proxima_visita ?? '',
      })
      setRespostas((v.respostas as Respostas) ?? {})
      if (v.checkin_lat != null && v.checkin_lng != null) setCheckin({ lat: v.checkin_lat, lng: v.checkin_lng, precisao: v.checkin_precisao_m ?? 0, em: v.checkin_em ?? v.data_hora })
    })
  }, [id])

  // Visita nova: retoma o relatório pendente, se houver; senão faz o check-in
  useEffect(() => {
    if (id) return
    lerRascunho().then(async (r) => {
      if (r && agendadaId && r.visitaId !== agendadaId) r = null
      if (!r && agendadaId) {
        // Agendada: traz cliente, local, tipo e assunto do planejamento e faz o check-in
        const v = await db.visitas.get(agendadaId)
        if (v)
          setF((s) => ({
            ...s,
            cliente_id: v.cliente_id,
            propriedade_id: v.propriedade_id ?? '',
            talhao_id: v.talhao_id ?? '',
            tipo: v.tipo,
            assunto: v.assunto ?? '',
          }))
      }
      if (r) {
        setF((s) => ({ ...s, ...(r.f as typeof f) }))
        setRespostas(r.respostas as Respostas)
        setCheckin(r.checkin)
        setFotos(
          (r.fotos ?? [])
            .filter((x) => x.dados)
            .map(({ dados, ...x }) => {
              const blob = new Blob([dados], { type: 'image/jpeg' })
              return { ...x, blob, dados, url: URL.createObjectURL(blob) }
            }),
        )
        if (r.visitaId) visitaIdNova.current = r.visitaId
        setRetomado(true)
      } else fazerCheckin()
      setPronto(true)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Veio de um talhão ou de uma propriedade: completa propriedade e produtor
  useEffect(() => {
    if (id || !base) return
    setF((s) => {
      let { propriedade_id, cliente_id } = s
      if (s.talhao_id && !propriedade_id) propriedade_id = base.talhoes.find((t) => t.id === s.talhao_id)?.propriedade_id ?? ''
      if (propriedade_id && !cliente_id) cliente_id = base.props.find((p) => p.id === propriedade_id)?.cliente_id ?? ''
      return propriedade_id === s.propriedade_id && cliente_id === s.cliente_id ? s : { ...s, propriedade_id, cliente_id }
    })
  }, [base, id])

  // Salva sozinho enquanto preenche (só visita nova)
  useEffect(() => {
    if (id || !pronto || !f.cliente_id) return
    const t = setTimeout(() => {
      const r: Rascunho = {
        visitaId: visitaIdNova.current,
        f,
        respostas,
        checkin,
        fotos: fotos.map(({ id: fid, dados, lat, lng, tirada_em }) => ({ id: fid, dados, lat, lng, tirada_em })),
        etapa: 'form',
        atualizado: '',
      }
      guardarRascunho(r)
    }, 400)
    return () => clearTimeout(t)
  }, [f, respostas, checkin, fotos, id, pronto])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [etapa])

  const cliente = clientes?.find((c) => c.id === f.cliente_id)
  const propSel = props?.find((p) => p.id === f.propriedade_id)
  const talhaoSel = talhoes?.find((t) => t.id === f.talhao_id)
  const mod = f.tipo === 'tecnica' ? modelo(f.assunto) : undefined
  const longe = useMemo(() => {
    if (!checkin || !propSel || propSel.lat == null || propSel.lng == null) return null
    const km = distanciaKm(checkin, { lat: propSel.lat, lng: propSel.lng })
    return km > 2 ? km : null
  }, [checkin, propSel])

  // Ao escolher o assunto, já traz cultura e área do talhão/propriedade
  function escolherAssunto(a: string) {
    setF((s) => ({ ...s, assunto: a }))
    preencherBase(a)
  }
  // Agendada com assunto: ao abrir, já traz cultura e área
  const preencheu = useRef(false)
  useEffect(() => {
    if (!agendadaId || preencheu.current || !pronto || !f.assunto || !propSel || retomado) return
    preencheu.current = true
    preencherBase(f.assunto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agendadaId, pronto, f.assunto, propSel, retomado])
  function preencherBase(a: string) {
    const m = modelo(a)
    if (!m) return
    setRespostas((r) => {
      const n = { ...r }
      const cultura = talhaoSel?.cultura ?? propSel?.cultura
      const area = talhaoSel?.area_ha ?? propSel?.area_total_ha
      if (cultura && m.campos.some((c) => c.id === 'cultura') && !n.cultura) n.cultura = cultura
      if (area && m.campos.some((c) => c.id === 'area') && !n.area) n.area = String(area).replace('.', ',')
      return n
    })
  }

  async function fazerCheckin() {
    setGpsMsg('Buscando sua localização…')
    try {
      const p = await pegarGps()
      setCheckin({ ...p, em: new Date().toISOString() })
      setGpsMsg('')
    } catch (e) {
      setGpsMsg((e as Error).message)
    }
  }

  async function addFotos(arquivos: FileList | null) {
    if (!arquivos) return
    // Foto só entra com o GPS ligado: cada uma sai carimbada com o local de onde foi tirada.
    let pos: { lat: number; lng: number }
    try {
      pos = await pegarGps(10000)
    } catch {
      setErro('Ligue a localização (GPS) do celular para adicionar fotos. Cada foto sai carimbada com o local onde foi tirada.')
      return
    }
    setErro('')
    const agora = new Date()
    const novas: FotoNova[] = []
    for (const a of Array.from(arquivos)) {
      const blob = await comprimirImagem(a, 1600, textoCarimbo(pos, agora, talhaoSel?.nome ?? propSel?.nome))
      novas.push({ id: novoId(), blob, dados: await blob.arrayBuffer(), url: URL.createObjectURL(blob), lat: pos?.lat ?? null, lng: pos?.lng ?? null, tirada_em: agora.toISOString() })
    }
    setFotos((s) => [...s, ...novas])
  }

  function continuar() {
    if (mod) {
      const falta = faltando(mod, respostas)
      if (falta.length) {
        setErro(`Falta preencher: ${falta.join(', ')}.`)
        return
      }
    }
    if (longe && !f.observacoes.trim()) {
      setErro(`Você está a ${longe.toFixed(1).replace('.', ',')} km da sede. Conte no complemento o motivo para seguir.`)
      return
    }
    setErro('')
    setEtapa('resumo')
  }

  async function gravar() {
    setSalvando(true)
    // Check-out: onde e quando o relatório foi finalizado
    let saida: { lat: number; lng: number } | null = null
    try {
      saida = await pegarGps(8000)
    } catch {
      /* segue sem check-out de GPS */
    }
    const visitaId = await salvar<Visita>('visitas', {
      id: id ?? visitaIdNova.current,
      status: 'realizada',
      cliente_id: f.cliente_id,
      propriedade_id: txt(f.propriedade_id),
      talhao_id: txt(f.talhao_id),
      tipo: f.tipo,
      assunto: f.tipo === 'tecnica' ? txt(f.assunto) : null,
      respostas: mod ? respostas : null,
      data_hora: new Date(f.data_hora).toISOString(),
      checkin_lat: checkin?.lat ?? null,
      checkin_lng: checkin?.lng ?? null,
      checkin_precisao_m: checkin?.precisao ?? null,
      checkin_em: checkin?.em ?? null,
      ...(id ? {} : { checkout_lat: saida?.lat ?? null, checkout_lng: saida?.lng ?? null, checkout_em: new Date().toISOString() }),
      estadio: f.tipo === 'tecnica' && !mod ? txt(f.estadio) : null,
      observacoes: txt(f.observacoes),
      recomendacoes: f.tipo === 'relacionamento' || mod ? null : txt(f.recomendacoes),
      produtos_interesse: f.tipo === 'negocio' ? txt(f.produtos_interesse) : null,
      valor_estimado: f.tipo === 'negocio' ? num(f.valor_estimado) : null,
      proxima_visita: txt(f.proxima_visita),
    })
    for (const ft of fotos) {
      await salvar<Foto>('fotos', { id: ft.id, visita_id: visitaId, caminho: null, lat: ft.lat, lng: ft.lng, tirada_em: ft.tirada_em, dados: ft.dados })
    }
    // Próxima visita combinada: já entra na agenda como visita planejada (8h, mesmo local e tipo)
    if (!id && f.proxima_visita) {
      await salvar<Visita>('visitas', {
        status: 'agendada',
        cliente_id: f.cliente_id,
        propriedade_id: txt(f.propriedade_id),
        talhao_id: txt(f.talhao_id),
        tipo: f.tipo,
        assunto: null,
        respostas: null,
        nota_agenda: `Combinada na visita de ${new Date().toLocaleDateString('pt-BR')}`,
        data_hora: new Date(`${f.proxima_visita}T08:00:00`).toISOString(),
        checkin_lat: null,
        checkin_lng: null,
        checkin_precisao_m: null,
        estadio: null,
        observacoes: null,
        recomendacoes: null,
        produtos_interesse: null,
        valor_estimado: null,
        proxima_visita: null,
      })
    }
    if (!id) await apagarRascunho()
    concluir(`/visitas/${visitaId}`)
  }

  async function descartar() {
    if (!id) await apagarRascunho()
    voltar(fecharPara)
  }

  async function apagar() {
    if (!id) return
    await excluirComDesfazer('visitas', id, 'Visita excluída.')
    concluir('/visitas')
  }

  const titulo = mod?.nome ?? talhaoSel?.nome ?? propSel?.nome ?? cliente?.nome ?? (id ? 'Editar visita' : 'Nova visita')
  const sub = f.tipo === 'tecnica' ? 'Visita técnica' : `Visita de ${TIPOS_VISITA[f.tipo].toLowerCase()}`
  const origem = agendadaId ? `/visitas/${agendadaId}` : qs.get('talhao') || qs.get('propriedade') ? `/propriedades/${f.propriedade_id}` : qs.get('cliente') ? `/clientes/${qs.get('cliente')}` : '/'
  const fecharPara = id ? `/visitas/${id}` : origem
  const fechar = () => (id || !f.cliente_id ? voltar(fecharPara) : setSairAberto(true))
  const nomeCli = new Map((clientes ?? []).map((c) => [c.id, c.nome]))
  const fb = sem(busca)
  const opcoes = (props ?? []).filter((p) => !fb || sem(`${p.nome} ${nomeCli.get(p.cliente_id) ?? ''} ${p.municipio ?? ''}`).includes(fb))

  if (etapa === 'resumo') {
    const linhas: [string, string | null | undefined][] = [
      ['Produtor', cliente?.nome],
      ['Local', propSel ? `${propSel.nome} · ${talhaoSel ? talhaoSel.nome : 'propriedade inteira'}` : null],
      ['Assunto', mod?.nome],
      ['Check-in', checkin ? `${fmtHora(checkin.em)} · precisão de ${checkin.precisao} m` : 'Sem check-in de GPS'],
      ...((mod ? linhasRelatorio(mod, respostas) : []) as [string, string][]),
      ['Estádio da cultura', f.tipo === 'tecnica' && !mod ? f.estadio : null],
      [mod ? 'Complemento' : 'Observações de campo', f.observacoes],
      ['Recomendações', f.tipo !== 'relacionamento' && !mod ? f.recomendacoes : null],
      ['Produtos de interesse', f.tipo === 'negocio' ? f.produtos_interesse : null],
      ['Valor estimado', f.tipo === 'negocio' && num(f.valor_estimado) != null ? num(f.valor_estimado)!.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null],
      ['Próxima visita', f.proxima_visita ? new Date(f.proxima_visita + 'T12:00:00').toLocaleDateString('pt-BR') : null],
      ['Fotos', fotos.length ? `${fotos.length} com local e hora` : null],
    ]
    return (
      <div className="tela">
        <TopoBranco titulo={titulo} sub={sub} voltar={() => setEtapa('form')} seta />
        <div className="miolo form pilha">
          <p className="dica" style={{ textAlign: 'left' }}>
            Confira antes de salvar. Ao salvar, o app registra o check-out (local e hora) da visita.
          </p>
          <div className="resumo">
            {linhas
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b className={(v ?? '').length > 40 || /Complemento|Observ|Recom/.test(k) ? 'largo' : ''}>{v}</b>
                </div>
              ))}
          </div>
          {fotos.length > 0 && (
            <div className="galeria">
              {fotos.map((ft, n) => (
                <button type="button" key={ft.id} className="foto-abrir" onClick={() => setFotoAberta(n)} aria-label="Ver foto">
                  <img src={ft.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={'rodape-fixo' + (id ? '' : ' rodape-duplo')}>
          <div className="miolo">
            {!id && <BotaoConfirmar rotulo="Descartar" className="descartar" confirmar="Descartar" texto="Tudo o que você preencheu neste relatório será apagado e não dá para recuperar. Se a visita estava agendada, ela continua na agenda." onConfirmar={descartar} />}
            <button type="button" className="botao largo" onClick={gravar} disabled={salvando}>
              {salvando ? 'Registrando check-out…' : 'Salvar relatório'}
            </button>
          </div>
        </div>
        {fotoAberta != null && fotos[fotoAberta] && (
          <Visor itens={fotos.map((ft) => ({ foto: { id: ft.id, tirada_em: ft.tirada_em, lat: ft.lat, lng: ft.lng } as Foto, url: ft.url }))} i={fotoAberta} setI={setFotoAberta} />
        )}
      </div>
    )
  }

  return (
    <div className="tela">
      <TopoBranco titulo={titulo} sub={cliente ? `${sub} · ${cliente.nome}` : 'Escolha onde é a visita'} voltar={fechar} />
      <div className="miolo form pilha">
        {retomado && (
          <div className="aviso" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icone nome="relogio" tam={18} />
            <span style={{ flex: 1 }}>Relatório pendente retomado. Tudo o que você preencheu foi guardado.</span>
          </div>
        )}
        <div className={'gps' + (checkin ? ' ok' : '')}>
          <span className="bola">
            <Icone nome={checkin ? 'check' : 'pin'} tam={20} />
          </span>
          <div>
            <b>{checkin ? `Check-in às ${fmtHora(checkin.em)}` : 'Check-in por GPS'}</b>
            <small>{checkin ? `Precisão de ${checkin.precisao} m · o check-out é feito ao salvar` : gpsMsg || 'Comprova sua presença na propriedade.'}</small>
          </div>
          <button type="button" className="botao peq branco" onClick={fazerCheckin}>
            {checkin ? 'Refazer' : 'Fazer'}
          </button>
        </div>
        {longe && <p className="alerta">Você está a {longe.toFixed(1).replace('.', ',')} km da sede da propriedade. Justifique no complemento.</p>}

        <div className="segmento">
          {(Object.keys(TIPOS_VISITA) as TipoVisita[]).map((t) => (
            <button type="button" key={t} className={f.tipo === t ? 'ativo' : ''} onClick={() => setF((s) => ({ ...s, tipo: t }))}>
              {TIPOS_VISITA[t]}
            </button>
          ))}
        </div>

        {propSel ? (
          <div className="pilha" style={{ gap: 8 }}>
            <div className="contexto">
              <span className="th-tex" style={{ ['--tex' as string]: texturaCultura(talhaoSel?.cultura ?? propSel.cultura) }} />
              <div>
                <small>{talhaoSel ? 'Visita no talhão' : 'Visita na propriedade'}</small>
                <b>{talhaoSel ? `${talhaoSel.nome} · ${propSel.nome}` : propSel.nome}</b>
                <small>
                  {cliente?.nome}
                  {propSel.safra && ` · safra ${propSel.safra}`}
                </small>
              </div>
              <button type="button" className="botao peq vidro" onClick={() => setF((s) => ({ ...s, propriedade_id: '', talhao_id: '' }))}>
                Trocar
              </button>
            </div>
            {(talhoes?.length ?? 0) > 0 && (
              <div className="talhoes-op solto">
                <button type="button" className={!f.talhao_id ? 'on' : ''} onClick={() => set('talhao_id')('')}>
                  Propriedade inteira
                </button>
                {talhoes!.map((t) => (
                  <button type="button" key={t.id} className={f.talhao_id === t.id ? 'on' : ''} onClick={() => set('talhao_id')(t.id)}>
                    {t.nome}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="pilha" style={{ gap: 8 }}>
            <span className="rotulo-solto">Onde é a visita?</span>
            {(props?.length ?? 0) > 4 && (
              <label className="busca clara">
                <Icone nome="busca" tam={18} />
                <input placeholder="Buscar fazenda ou produtor" value={busca} onChange={(e) => setBusca(e.target.value)} />
              </label>
            )}
            {props && props.length === 0 && (
              <p className="alerta">
                Cadastre uma área primeiro. <a href="#/areas/nova">Cadastrar agora</a>
              </p>
            )}
            {opcoes.slice(0, 8).map((p) => {
              const ts = base!.talhoes.filter((t) => t.propriedade_id === p.id)
              const escolher = (tid = '') => setF((s) => ({ ...s, propriedade_id: p.id, talhao_id: tid, cliente_id: p.cliente_id }))
              return (
                <div className="local" key={p.id}>
                  <button type="button" onClick={() => escolher()}>
                    <span className="th-tex" />
                    <div>
                      <b>{p.nome}</b>
                      <small>
                        {nomeCli.get(p.cliente_id)}
                        {ts.length ? ` · ${ts.length} ${ts.length === 1 ? 'talhão' : 'talhões'}` : ' · propriedade inteira'}
                      </small>
                    </div>
                    <Icone nome="seta" tam={18} />
                  </button>
                  {ts.length > 0 && (
                    <div className="talhoes-op">
                      {ts.map((t) => (
                        <button type="button" key={t.id} onClick={() => escolher(t.id)}>
                          {t.nome}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {f.cliente_id && f.tipo === 'tecnica' && !f.assunto && (
          <div className="pilha" style={{ gap: 8 }}>
            <span className="rotulo-solto">Assunto da visita</span>
            <div className="assuntos">
              {MODELOS.map((m) => (
                <button type="button" key={m.id} onClick={() => escolherAssunto(m.id)}>
                  <span className="assunto-ico">
                    <Icone nome={m.icone} tam={20} />
                  </span>
                  <div>
                    <b>{m.nome}</b>
                    <small>{m.resumo}</small>
                  </div>
                  <Icone nome="seta" tam={18} />
                </button>
              ))}
              <button type="button" onClick={() => setF((s) => ({ ...s, assunto: 'outro' }))}>
                <span className="assunto-ico">
                  <Icone nome="editar" tam={20} />
                </span>
                <div>
                  <b>Outro assunto</b>
                  <small>Relatório livre: observações e recomendações</small>
                </div>
                <Icone nome="seta" tam={18} />
              </button>
            </div>
          </div>
        )}

        {f.cliente_id && (f.tipo !== 'tecnica' || f.assunto) && (
          <>
            {f.tipo === 'tecnica' && (
              <div className="assunto-sel">
                <Icone nome={mod?.icone ?? 'editar'} tam={18} />
                <b>{mod?.nome ?? 'Outro assunto'}</b>
                <button type="button" className="link-texto" onClick={() => setF((s) => ({ ...s, assunto: '' }))}>
                  Trocar
                </button>
              </div>
            )}

            {mod && <FormRelatorio modelo={mod} r={respostas} onChange={setRespostas} produtosUsados={base?.usados} talhoes={talhoes?.map((t) => t.nome)} cadastro={base?.cadastro} />}

            {f.tipo === 'tecnica' && !mod && (
              <Escolha rotulo="Estádio da cultura" valor={f.estadio} onChange={set('estadio')} vazio="Selecionar" opcoes={[...new Set([...ESTADIOS, ...(f.estadio ? [f.estadio] : [])])].map((e) => ({ valor: e, rotulo: e }))} />
            )}

            {mod ? (
              <Complemento titulo="Complemento opcional" sub="Inclua demais informações que desejar" valor={f.observacoes} onChange={set('observacoes')} placeholder="Informações adicionais sobre a visita" />
            ) : (
              <>
                <Complemento titulo="Observações de campo" sub="Pragas, doenças, daninhas, stand, sintomas" valor={f.observacoes} onChange={set('observacoes')} placeholder="O que você viu na visita" />
                {f.tipo !== 'relacionamento' && (
                  <Complemento titulo="Recomendações" sub="O que foi orientado ao produtor" valor={f.recomendacoes} onChange={set('recomendacoes')} placeholder="Ex.: aplicar fungicida em 7 dias" />
                )}
              </>
            )}
            {f.tipo === 'negocio' && (
              <>
                <Complemento titulo="Produtos de interesse" valor={f.produtos_interesse} onChange={set('produtos_interesse')} max={500} placeholder="Produtos, volumes, prazos" />
                <Campo rotulo="Valor estimado (R$)" valor={f.valor_estimado} onChange={set('valor_estimado')} modo="decimal" placeholder="0,00" />
              </>
            )}

            <div className="bloco">
              <span className="bloco-titulo">
                <b>Fotos</b>
                <small>Cada foto sai carimbada com data, hora e coordenadas</small>
              </span>
              <div className="galeria">
                {fotos.map((ft) => (
                  <div className="foto-nova" key={ft.id}>
                    <button type="button" className="foto-abrir" onClick={() => setFotoAberta(fotos.indexOf(ft))} aria-label="Ver foto">
                      <img src={ft.url} alt="" />
                    </button>
                    <button type="button" aria-label="Remover foto" onClick={() => setFotos((s) => s.filter((x) => x.id !== ft.id))}>
                      <Icone nome="fechar" tam={16} />
                    </button>
                  </div>
                ))}
                <label className="add-foto">
                  <Icone nome="camera" tam={24} />
                  Adicionar
                  <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => addFotos(e.target.files)} />
                </label>
              </div>
            </div>

            <Campo rotulo="Próxima visita" valor={f.proxima_visita} onChange={set('proxima_visita')} tipo="date" dica="Já entra na sua agenda como visita planejada." />
          </>
        )}
        {erro && <p className="aviso erro">{erro}</p>}
        {id && <BotaoConfirmar rotulo="Excluir visita" onConfirmar={apagar} />}
      </div>
      <div className={'rodape-fixo' + (id ? '' : ' rodape-duplo')}>
        <div className="miolo">
          {!id && <BotaoConfirmar rotulo="Descartar" className="descartar" confirmar="Descartar" texto="Tudo o que você preencheu neste relatório será apagado e não dá para recuperar. Se a visita estava agendada, ela continua na agenda." onConfirmar={descartar} />}
          <button type="button" className="botao largo" disabled={!f.cliente_id || (f.tipo === 'tecnica' && !f.assunto)} onClick={continuar}>
            Continuar
          </button>
        </div>
      </div>

      {sairAberto && (
        <div className="folha-fundo" onClick={() => setSairAberto(false)}>
          <div className="folha" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <i className="folha-alca" />
            <b>Finalize depois</b>
            <p>O relatório fica guardado no aparelho e aparece no Início para você terminar. Só é possível manter um relatório pendente por vez.</p>
            <p>Se não for finalizado até o fim do dia seguinte, ele é apagado.</p>
            <button type="button" className="botao largo" onClick={() => voltar(fecharPara)}>
              Entendi
            </button>
            <button type="button" className="link-texto" onClick={() => setSairAberto(false)}>
              Voltar ao relatório
            </button>
          </div>
        </div>
      )}
      {fotoAberta != null && fotos[fotoAberta] && (
          <Visor itens={fotos.map((ft) => ({ foto: { id: ft.id, tirada_em: ft.tirada_em, lat: ft.lat, lng: ft.lng } as Foto, url: ft.url }))} i={fotoAberta} setI={setFotoAberta} />
        )}
    </div>
  )
}
