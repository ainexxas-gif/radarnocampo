import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir, novoId, salvar, type Foto, type TipoVisita, type Visita } from '../db'
import { BotaoConfirmar, Cabecalho, Campo, Escolha, Grupo, Texto } from '../components/ui'
import { Icone } from '../components/Icone'
import { comprimirImagem, distanciaKm, num, pegarGps, TIPOS_VISITA, txt, type Posicao } from '../util'

function agoraLocal() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

type FotoNova = { id: string; blob: Blob; url: string; lat: number | null; lng: number | null; tirada_em: string }

export default function VisitaForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const [f, setF] = useState({
    cliente_id: qs.get('cliente') ?? '',
    propriedade_id: qs.get('propriedade') ?? '',
    talhao_id: '',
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

  const clientes = useLiveQuery(async () => ativos(await db.clientes.orderBy('nome').toArray()), [])
  const props = useLiveQuery(
    async () => (f.cliente_id ? ativos(await db.propriedades.where('cliente_id').equals(f.cliente_id).toArray()) : []),
    [f.cliente_id],
  )
  const talhoes = useLiveQuery(
    async () => (f.propriedade_id ? ativos(await db.talhoes.where('propriedade_id').equals(f.propriedade_id).toArray()) : []),
    [f.propriedade_id],
  )

  // Carrega visita existente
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
      if (v.checkin_lat != null && v.checkin_lng != null)
        setCheckin({ lat: v.checkin_lat, lng: v.checkin_lng, precisao: v.checkin_precisao_m ?? 0 })
    })
  }, [id])

  // Se o cliente tem uma única propriedade, já seleciona
  useEffect(() => {
    if (!id && props && props.length === 1 && !f.propriedade_id) setF((s) => ({ ...s, propriedade_id: props[0].id }))
  }, [props, id, f.propriedade_id])

  // Check-in automático ao abrir uma visita nova
  useEffect(() => {
    if (!id) fazerCheckin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const propSel = props?.find((p) => p.id === f.propriedade_id)
  const longe = useMemo(() => {
    if (!checkin || !propSel || propSel.lat == null || propSel.lng == null) return null
    const km = distanciaKm(checkin, { lat: propSel.lat, lng: propSel.lng })
    return km > 2 ? km : null
  }, [checkin, propSel])

  async function fazerCheckin() {
    setGpsMsg('Registrando sua localização…')
    try {
      const p = await pegarGps()
      setCheckin(p)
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

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (longe && !f.observacoes.trim()) {
      setErro(`Você está a ${longe.toFixed(1)} km da sede. Escreva nas observações o motivo para seguir.`)
      return
    }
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
      estadio: txt(f.estadio),
      observacoes: txt(f.observacoes),
      recomendacoes: txt(f.recomendacoes),
      produtos_interesse: txt(f.produtos_interesse),
      valor_estimado: num(f.valor_estimado),
      proxima_visita: txt(f.proxima_visita),
    })
    for (const ft of fotos) {
      await salvar<Foto>('fotos', {
        id: ft.id,
        visita_id: visitaId,
        caminho: null,
        lat: ft.lat,
        lng: ft.lng,
        tirada_em: ft.tirada_em,
        blob: ft.blob,
      })
    }
    nav(`/visitas/${visitaId}`, { replace: true })
  }

  async function apagar() {
    if (!id) return
    await excluir('visitas', id)
    nav('/visitas', { replace: true })
  }

  return (
    <form className="pagina" onSubmit={enviar}>
      <Cabecalho titulo={id ? 'Editar visita' : 'Nova visita'} voltar={id ? `/visitas/${id}` : '/'} />

      <div className={'checkin ' + (checkin ? 'ok' : '')}>
        <Icone nome={checkin ? 'check' : 'pin'} tam={22} />
        <div>
          {checkin ? (
            <>
              <b>Check-in registrado</b>
              <small>
                {checkin.lat.toFixed(5)}, {checkin.lng.toFixed(5)} · precisão de {checkin.precisao} m
              </small>
            </>
          ) : (
            <>
              <b>Check-in por GPS</b>
              <small>{gpsMsg || 'Comprova sua presença na propriedade, mesmo sem sinal.'}</small>
            </>
          )}
        </div>
        <button type="button" className="botao pequeno contorno" onClick={fazerCheckin}>
          {checkin ? 'Refazer' : 'Fazer'}
        </button>
      </div>
      {longe && <p className="alerta">Você está a {longe.toFixed(1).replace('.', ',')} km da sede da propriedade. Justifique nas observações.</p>}

      <Grupo titulo="Onde">
        <Escolha
          rotulo="Cliente"
          obrigatorio
          valor={f.cliente_id}
          onChange={(v) => setF((s) => ({ ...s, cliente_id: v, propriedade_id: '', talhao_id: '' }))}
          vazio="Selecione o cliente"
          opcoes={(clientes ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
        />
        {clientes && clientes.length === 0 && <p className="dica">Cadastre um cliente primeiro na aba Clientes.</p>}
        {f.cliente_id && (props?.length ?? 0) > 0 && (
          <Escolha
            rotulo="Propriedade"
            valor={f.propriedade_id}
            onChange={(v) => setF((s) => ({ ...s, propriedade_id: v, talhao_id: '' }))}
            vazio="Selecione a propriedade"
            opcoes={(props ?? []).map((p) => ({ valor: p.id, rotulo: p.nome }))}
          />
        )}
        {f.propriedade_id && (talhoes?.length ?? 0) > 0 && (
          <Escolha
            rotulo="Talhão"
            valor={f.talhao_id}
            onChange={set('talhao_id')}
            vazio="Propriedade inteira"
            opcoes={(talhoes ?? []).map((t) => ({ valor: t.id, rotulo: `${t.nome}${t.cultura ? ' · ' + t.cultura : ''}` }))}
          />
        )}
      </Grupo>

      <Grupo titulo="Tipo de visita">
        <div className="tipos">
          {(Object.keys(TIPOS_VISITA) as TipoVisita[]).map((t) => (
            <button type="button" key={t} className={f.tipo === t ? 'ativo' : ''} onClick={() => setF((s) => ({ ...s, tipo: t }))}>
              {TIPOS_VISITA[t]}
            </button>
          ))}
        </div>
        <Campo rotulo="Data e hora" valor={f.data_hora} onChange={set('data_hora')} tipo="datetime-local" />
      </Grupo>

      <Grupo titulo="O que você viu">
        {f.tipo === 'tecnica' && <Campo rotulo="Estádio da cultura" valor={f.estadio} onChange={set('estadio')} placeholder="Ex.: V4, R1, perfilhamento" />}
        <Texto rotulo="Observações de campo" valor={f.observacoes} onChange={set('observacoes')} placeholder="Pragas, doenças, daninhas, stand, sintomas de deficiência…" />
        {f.tipo !== 'relacionamento' && <Texto rotulo="Recomendações e orientações" valor={f.recomendacoes} onChange={set('recomendacoes')} placeholder="O que foi orientado ao produtor" />}
        {f.tipo === 'negocio' && (
          <>
            <Texto rotulo="Produtos de interesse" valor={f.produtos_interesse} onChange={set('produtos_interesse')} />
            <Campo rotulo="Valor estimado (R$)" valor={f.valor_estimado} onChange={set('valor_estimado')} modo="decimal" />
          </>
        )}
      </Grupo>

      <Grupo titulo="Fotos">
        {fotos.length > 0 && (
          <div className="galeria">
            {fotos.map((ft) => (
              <div className="foto-nova" key={ft.id}>
                <img src={ft.url} alt="" />
                <button type="button" aria-label="Remover foto" onClick={() => setFotos((s) => s.filter((x) => x.id !== ft.id))}>
                  <Icone nome="lixo" tam={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <label className="botao claro">
          <Icone nome="camera" tam={18} /> {fotos.length ? 'Adicionar mais fotos' : 'Tirar ou escolher fotos'}
          <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => addFotos(e.target.files)} />
        </label>
        <p className="dica">As fotos guardam a localização e são enviadas quando houver sinal.</p>
      </Grupo>

      <Grupo titulo="Próximo passo">
        <Campo rotulo="Próxima visita" valor={f.proxima_visita} onChange={set('proxima_visita')} tipo="date" dica="Aparece na tela inicial em Próximas visitas." />
      </Grupo>

      {erro && <p className="aviso erro">{erro}</p>}
      <div className="acoes-rodape">
        <button className="botao grande" type="submit" disabled={!f.cliente_id || salvando}>
          <Icone nome="check" tam={20} /> {salvando ? 'Salvando…' : 'Salvar visita'}
        </button>
      </div>
      {id && <BotaoConfirmar rotulo="Excluir visita" confirmar="Toque de novo para excluir" onConfirmar={apagar} />}
    </form>
  )
}
