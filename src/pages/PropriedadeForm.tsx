import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db, salvar, type Propriedade } from '../db'
import { Campo, Complemento, EscolhaUF, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { num, pegarGps, txt } from '../util'

export default function PropriedadeForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const [clienteId, setClienteId] = useState(qs.get('cliente') ?? '')
  const [f, setF] = useState({ nome: '', municipio: '', uf: '', area_total_ha: '', lat: '', lng: '', observacoes: '' })
  const [gpsMsg, setGpsMsg] = useState('')
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  useEffect(() => {
    if (id) {
      db.propriedades.get(id).then((p) => {
        if (!p) return
        setClienteId(p.cliente_id)
        setF({
          nome: p.nome,
          municipio: p.municipio ?? '',
          uf: p.uf ?? '',
          area_total_ha: p.area_total_ha?.toString() ?? '',
          lat: p.lat?.toString() ?? '',
          lng: p.lng?.toString() ?? '',
          observacoes: p.observacoes ?? '',
        })
      })
    } else if (clienteId) {
      // Sugere município/UF do cliente
      db.clientes.get(clienteId).then((c) => c && setF((s) => ({ ...s, municipio: c.municipio ?? '', uf: c.uf ?? '' })))
    }
  }, [id, clienteId])

  async function gps() {
    setGpsMsg('Buscando localização…')
    try {
      const p = await pegarGps()
      setF((s) => ({ ...s, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }))
      setGpsMsg(`Localização capturada (precisão de ${p.precisao} m).`)
    } catch (e) {
      setGpsMsg((e as Error).message)
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const novoId = await salvar<Propriedade>('propriedades', {
      id,
      cliente_id: clienteId,
      nome: f.nome.trim(),
      municipio: txt(f.municipio),
      uf: txt(f.uf),
      area_total_ha: num(f.area_total_ha),
      lat: num(f.lat),
      lng: num(f.lng),
      observacoes: txt(f.observacoes),
    })
    nav(`/propriedades/${novoId}`, { replace: true })
  }

  return (
    <form className="tela" onSubmit={enviar}>
      <TopoBranco titulo={id ? 'Editar propriedade' : 'Nova propriedade'} voltar={id ? `/propriedades/${id}` : `/clientes/${clienteId}`} />
      <div className="miolo form pilha">
      <div className="bloco">
        <span className="bloco-titulo"><b>Propriedade</b></span>
        <Campo rotulo="Nome da fazenda ou sítio" valor={f.nome} onChange={set('nome')} obrigatorio />
        <div className="linha">
          <Campo rotulo="Município" valor={f.municipio} onChange={set('municipio')} />
          <EscolhaUF valor={f.uf} onChange={set('uf')} />
        </div>
        <Campo rotulo="Área total (ha)" valor={f.area_total_ha} onChange={set('area_total_ha')} modo="decimal" />
      </div>
      <div className="bloco">
        <span className="bloco-titulo"><b>Localização da sede</b></span>
        <button type="button" className="botao claro" onClick={gps}>
          <Icone nome="mira" tam={18} /> Usar minha localização agora
        </button>
        {gpsMsg && <p className="dica">{gpsMsg}</p>}
        <div className="linha">
          <Campo rotulo="Latitude" valor={f.lat} onChange={set('lat')} modo="decimal" />
          <Campo rotulo="Longitude" valor={f.lng} onChange={set('lng')} modo="decimal" />
        </div>
        <p className="dica">Com a sede marcada, o app avisa quando o check-in da visita estiver longe da fazenda.</p>
      </div>
      <Complemento titulo="Observações" valor={f.observacoes} onChange={set('observacoes')} placeholder="Acesso, porteira, referências para chegar" />
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button className="botao largo" type="submit" disabled={!clienteId}>
            Salvar propriedade
          </button>
        </div>
      </div>
    </form>
  )
}
