import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db, excluir, salvar, type Talhao } from '../db'
import { Cabecalho, Campo, Texto } from '../components/ui'
import { num, pegarGps, txt } from '../util'

const CULTURAS = ['Soja', 'Milho', 'Milho safrinha', 'Algodão', 'Feijão', 'Trigo', 'Sorgo', 'Café', 'Cana-de-açúcar', 'Pastagem', 'Citros', 'Eucalipto']

function safraAtual() {
  const d = new Date()
  const a = d.getFullYear()
  return d.getMonth() >= 6 ? `${a}/${String(a + 1).slice(2)}` : `${a - 1}/${String(a).slice(2)}`
}

export default function TalhaoForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const [propId, setPropId] = useState(qs.get('propriedade') ?? '')
  const [f, setF] = useState({ nome: '', area_ha: '', cultura: '', safra: safraAtual(), lat: '', lng: '', observacoes: '' })
  const [gpsMsg, setGpsMsg] = useState('')
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  useEffect(() => {
    if (!id) return
    db.talhoes.get(id).then((t) => {
      if (!t) return
      setPropId(t.propriedade_id)
      setF({
        nome: t.nome,
        area_ha: t.area_ha?.toString() ?? '',
        cultura: t.cultura ?? '',
        safra: t.safra ?? '',
        lat: t.lat?.toString() ?? '',
        lng: t.lng?.toString() ?? '',
        observacoes: t.observacoes ?? '',
      })
    })
  }, [id])

  async function gps() {
    setGpsMsg('Buscando localização…')
    try {
      const p = await pegarGps()
      setF((s) => ({ ...s, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }))
      setGpsMsg(`Ponto capturado (precisão de ${p.precisao} m).`)
    } catch (e) {
      setGpsMsg((e as Error).message)
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    await salvar<Talhao>('talhoes', {
      id,
      propriedade_id: propId,
      nome: f.nome.trim(),
      area_ha: num(f.area_ha),
      cultura: txt(f.cultura),
      safra: txt(f.safra),
      lat: num(f.lat),
      lng: num(f.lng),
      observacoes: txt(f.observacoes),
    })
    nav(`/propriedades/${propId}`, { replace: true })
  }

  async function apagar() {
    if (!id || !confirm('Excluir este talhão?')) return
    await excluir('talhoes', id)
    nav(`/propriedades/${propId}`, { replace: true })
  }

  return (
    <form className="pagina" onSubmit={enviar}>
      <Cabecalho titulo={id ? 'Editar talhão' : 'Novo talhão'} voltar={`/propriedades/${propId}`} />
      <Campo rotulo="Nome ou número do talhão" valor={f.nome} onChange={set('nome')} obrigatorio placeholder="Ex.: T1, Pivô 2" />
      <Campo rotulo="Área (ha)" valor={f.area_ha} onChange={set('area_ha')} modo="decimal" />
      <label className="campo">
        <span>Cultura</span>
        <input list="culturas" value={f.cultura} onChange={(e) => set('cultura')(e.target.value)} />
        <datalist id="culturas">
          {CULTURAS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <Campo rotulo="Safra" valor={f.safra} onChange={set('safra')} placeholder="2026/27" />
      <div className="linha">
        <Campo rotulo="Latitude" valor={f.lat} onChange={set('lat')} modo="decimal" />
        <Campo rotulo="Longitude" valor={f.lng} onChange={set('lng')} modo="decimal" />
      </div>
      <button type="button" className="botao claro" onClick={gps}>
        📍 Usar minha localização (centro do talhão)
      </button>
      {gpsMsg && <p className="dica">{gpsMsg}</p>}
      <p className="dica">Desenho do contorno no mapa e importação de KML entram numa próxima versão.</p>
      <Texto rotulo="Observações" valor={f.observacoes} onChange={set('observacoes')} />
      <button className="botao grande" type="submit" disabled={!propId}>
        Salvar
      </button>
      {id && (
        <button type="button" className="botao perigo" onClick={apagar}>
          Excluir talhão
        </button>
      )}
    </form>
  )
}
