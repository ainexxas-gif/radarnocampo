import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir, novoId, salvar, type Foto, type TipoVisita, type Visita } from '../db'
import { BotaoConfirmar, Campo, Complemento, Escolha, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { texturaCultura } from '../texturas'
import { comprimirImagem, distanciaKm, num, pegarGps, TIPOS_VISITA, txt, type Posicao } from '../util'

function agoraLocal() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

type FotoNova = { id: string; blob: Blob; url: string; lat: number | null; lng: number | null; tirada_em: string }

const ESTADIOS = ['VE', 'VC', 'V1', 'V2', 'V3', 'V4', 'V6', 'V8', 'Vn', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'Perfilhamento', 'Florescimento', 'Enchimento de grãos', 'Maturação', 'Colheita']

export default function VisitaForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const [etapa, setEtapa] = useState<'form' | 'resumo'>('form')
  const [f, setF] = useState({
    cliente_id: qs.get('cliente') ?? '',
    propriedade_id: qs.get('propriedade') ?? '',
    talhao_id: qs.get('talhao') ?? '',
    tipo: 'tecnica' as TipoVisita,
    data_hora: agoraLocal(),
    estadio: '',
    observacoes: '',
    recomendacoes: '',
    produtos_interesse: '',
    valor_estimado: '',
    proxima_visita: '',
  })
  const [checkin, setCheckin] = useState<Posicao | null>(null)
  const [gpsMsg, setGpsMsg] = useState('')
  const [fotos, setFotos] = useState<FotoNova[]>([])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  const [busca, setBusca] = useState('')
  const base = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const props = ativos(await db.propriedades.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const talhoes = ativos(await db.talhoes.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    return { clientes, props, talhoes }
  }, [])
  const clientes = base?.clientes
  const props = base?.props
  const talhoes = base?.talhoes.filter((t) => t.propriedade_id === f.propriedade_id)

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

  function escolherLocal(propId: string, talhaoId = '') {
    const p = props?.find((x) => x.id === propId)
    setF((s) => ({ ...s, propriedade_id: propId, talhao_id: talhaoId, cliente_id: p?.cliente_id ?? s.cliente_id }))
  }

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
        data_hora: d.toISOString().slice(0, 16),
        estadio: v.estadio ?? '',
        observacoes: v.observacoes ?? '',
        recomendacoes: v.recomendacoes ?? '',
        produtos_interesse: v.produtos_interesse ?? '',
        valor_estimado: v.valor_estimado?.toString() ?? '',
        proxima_visita: v.proxima_visita ?? '',
      })
      if (v.checkin_lat != null && v.checkin_lng != null) setCheckin({ lat: v.checkin_lat, lng: v.checkin_lng, precisao: v.checkin_precisao_m ?? 0 })
    })
  }, [id])

  useEffect(() => {
    if (!id) fazerCheckin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [etapa])

  const cliente = clientes?.find((c) => c.id === f.cliente_id)
  const propSel = props?.find((p) => p.id === f.propriedade_id)
  const talhaoSel = talhoes?.find((t) => t.id === f.talhao_id)
  const longe = useMemo(() => {
    if (!checkin || !propSel || propSel.lat == null || propSel.lng == null) return null
    const km = distanciaKm(checkin, { lat: propSel.lat, lng: propSel.lng })
    return km > 2 ? km : null
  }, [checkin, propSel])

  async function fazerCheckin() {
    setGpsMsg('Buscando sua localização…')
    try {
      setCheckin(await pegarGps())
      setGpsMsg('')
    } catch (e) {
      setGpsMsg((e as Error).message)
    }
  }

  async function addFotos(arquivos: FileList | null) {
    if (!arquivos) return
    let pos: Posicao | null = checkin
    try {
      pos = await pegarGps()
    } catch {
      /* usa a do check-in */
    }
    const novas: FotoNova[] = []
    for (const a of Array.from(arquivos)) {
      const blob = await comprimirImagem(a)
      novas.push({ id: novoId(), blob, url: URL.createObjectURL(blob), lat: pos?.lat ?? null, lng: pos?.lng ?? null, tirada_em: new Date().toISOString() })
    }
    setFotos((s) => [...s, ...novas])
  }

  function continuar() {
    if (longe && !f.observacoes.trim()) {
      setErro(`Você está a ${longe.toFixed(1).replace('.', ',')} km da sede. Conte nas observações o motivo para seguir.`)
      return
    }
    setErro('')
    setEtapa('resumo')
  }

  async function gravar() {
    setSalvando(true)
    const visitaId = await salvar<Visita>('visitas', {
      id,
      cliente_id: f.cliente_id,
      propriedade_id: txt(f.propriedade_id),
      talhao_id: txt(f.talhao_id),
      tipo: f.tipo,
      data_hora: new Date(f.data_hora).toISOString(),
      checkin_lat: checkin?.lat ?? null,
      checkin_lng: checkin?.lng ?? null,
      checkin_precisao_m: checkin?.precisao ?? null,
      estadio: f.tipo === 'tecnica' ? txt(f.estadio) : null,
      observacoes: txt(f.observacoes),
      recomendacoes: f.tipo === 'relacionamento' ? null : txt(f.recomendacoes),
      produtos_interesse: f.tipo === 'negocio' ? txt(f.produtos_interesse) : null,
      valor_estimado: f.tipo === 'negocio' ? num(f.valor_estimado) : null,
      proxima_visita: txt(f.proxima_visita),
    })
    for (const ft of fotos) {
      await salvar<Foto>('fotos', { id: ft.id, visita_id: visitaId, caminho: null, lat: ft.lat, lng: ft.lng, tirada_em: ft.tirada_em, blob: ft.blob })
    }
    nav(`/visitas/${visitaId}`, { replace: true })
  }

  async function apagar() {
    if (!id) return
    await excluir('visitas', id)
    nav('/visitas', { replace: true })
  }

  const titulo = talhaoSel?.nome ?? propSel?.nome ?? cliente?.nome ?? (id ? 'Editar visita' : 'Nova visita')
  const sub = TIPOS_VISITA[f.tipo] === 'Técnica' ? 'Visita técnica' : `Visita de ${TIPOS_VISITA[f.tipo].toLowerCase()}`
  const origem = qs.get('talhao') || qs.get('propriedade') ? `/propriedades/${f.propriedade_id}` : qs.get('cliente') ? `/clientes/${qs.get('cliente')}` : '/visitas'
  const fecharPara = id ? `/visitas/${id}` : origem
  const nomeCli = new Map((clientes ?? []).map((c) => [c.id, c.nome]))
  const fb = busca.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const opcoes = (props ?? []).filter(
    (p) => !fb || `${p.nome} ${nomeCli.get(p.cliente_id) ?? ''} ${p.municipio ?? ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(fb),
  )

  if (etapa === 'resumo') {
    const linhas: [string, string | null | undefined][] = [
      ['Produtor', cliente?.nome],
      ['Propriedade', propSel?.nome],
      ['Talhão', talhaoSel ? `${talhaoSel.nome}${talhaoSel.cultura ? ' · ' + talhaoSel.cultura : ''}` : propSel ? 'Propriedade inteira' : null],
      ['Data e hora', new Date(f.data_hora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })],
      ['Check-in', checkin ? `Registrado · precisão de ${checkin.precisao} m` : 'Sem check-in de GPS'],
      ['Estádio da cultura', f.tipo === 'tecnica' ? f.estadio : null],
      ['Observações de campo', f.observacoes],
      ['Recomendações', f.tipo !== 'relacionamento' ? f.recomendacoes : null],
      ['Produtos de interesse', f.tipo === 'negocio' ? f.produtos_interesse : null],
      ['Valor estimado', f.tipo === 'negocio' && num(f.valor_estimado) != null ? num(f.valor_estimado)!.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null],
      ['Próxima visita', f.proxima_visita ? new Date(f.proxima_visita + 'T12:00:00').toLocaleDateString('pt-BR') : null],
      ['Fotos', fotos.length ? `${fotos.length} nova${fotos.length > 1 ? 's' : ''}` : null],
    ]
    return (
      <div className="tela">
        <TopoBranco titulo={titulo} sub={sub} voltar={() => setEtapa('form')} seta />
        <div className="miolo form pilha">
          <p className="dica" style={{ textAlign: 'left' }}>
            Confira antes de salvar. Para mudar algo, toque na seta acima.
          </p>
          <div className="resumo">
            {linhas
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b className={k.startsWith('Observ') || k.startsWith('Recom') ? 'largo' : ''}>{v}</b>
                </div>
              ))}
          </div>
          {fotos.length > 0 && (
            <div className="galeria">
              {fotos.map((ft) => (
                <img key={ft.id} src={ft.url} alt="" />
              ))}
            </div>
          )}
        </div>
        <div className="rodape-fixo">
          <div className="miolo">
            <button type="button" className="botao perigo largo" onClick={() => nav(fecharPara)}>
              Descartar relatório
            </button>
            <button type="button" className="botao largo" onClick={gravar} disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar relatório'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="tela">
      <TopoBranco titulo={titulo} sub={cliente ? `${sub} · ${cliente.nome}` : 'Escolha onde é a visita'} voltar={fecharPara} />
      <div className="miolo form pilha">
        <div className={'gps' + (checkin ? ' ok' : '')}>
          <span className="bola">
            <Icone nome={checkin ? 'check' : 'pin'} tam={20} />
          </span>
          <div>
            <b>{checkin ? 'Check-in registrado' : 'Check-in por GPS'}</b>
            <small>{checkin ? `Precisão de ${checkin.precisao} m · salvo mesmo sem sinal` : gpsMsg || 'Comprova sua presença na propriedade.'}</small>
          </div>
          <button type="button" className="botao peq branco" onClick={fazerCheckin}>
            {checkin ? 'Refazer' : 'Fazer'}
          </button>
        </div>
        {longe && <p className="alerta">Você está a {longe.toFixed(1).replace('.', ',')} km da sede da propriedade. Justifique nas observações.</p>}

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
              return (
                <div className="local" key={p.id}>
                  <button type="button" onClick={() => escolherLocal(p.id)}>
                    <span className="th-tex" style={{ ['--tex' as string]: texturaCultura(p.cultura ?? ts[0]?.cultura ?? null) }} />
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
                        <button type="button" key={t.id} onClick={() => escolherLocal(p.id, t.id)}>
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
        {f.cliente_id && (
          <>
        {f.tipo === 'tecnica' && (
          <Escolha rotulo="Estádio da cultura" valor={f.estadio} onChange={set('estadio')} vazio="Selecionar" opcoes={[...new Set([...ESTADIOS, ...(f.estadio ? [f.estadio] : [])])].map((e) => ({ valor: e, rotulo: e }))} />
        )}
        <div className="linha">
          <Campo rotulo="Data e hora" valor={f.data_hora} onChange={set('data_hora')} tipo="datetime-local" />
        </div>

        <Complemento titulo="Observações de campo" sub="Pragas, doenças, daninhas, stand, sintomas" valor={f.observacoes} onChange={set('observacoes')} placeholder="O que você viu na visita" />
        {f.tipo !== 'relacionamento' && (
          <Complemento titulo="Recomendações" sub="O que foi orientado ao produtor" valor={f.recomendacoes} onChange={set('recomendacoes')} placeholder="Ex.: aplicar fungicida em 7 dias" />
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
            <small>Guardam a localização e sobem quando houver sinal</small>
          </span>
          <div className="galeria">
            {fotos.map((ft) => (
              <div className="foto-nova" key={ft.id}>
                <img src={ft.url} alt="" />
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

        <Campo rotulo="Próxima visita" valor={f.proxima_visita} onChange={set('proxima_visita')} tipo="date" dica="Aparece no início e na agenda." />
        {erro && <p className="aviso erro">{erro}</p>}
          </>
        )}
        {id && <BotaoConfirmar rotulo="Excluir visita" confirmar="Toque de novo para excluir" onConfirmar={apagar} />}
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button type="button" className="botao largo" disabled={!f.cliente_id} onClick={continuar}>
            Continuar
          </button>
        </div>
      </div>
    </div>
  )
}
