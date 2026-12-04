import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir, novoId, salvar, type Propriedade, type Talhao } from '../db'
import { Avatar, Campo, Complemento, EscolhaUF, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { CULTURAS, num, pegarGps, safraAtual, txt } from '../util'

type LinhaTalhao = { id: string; nome: string; area_ha: string; cultura: string; existente: boolean }

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const novaLinha = (n: number, cultura: string): LinhaTalhao => ({ id: novoId(), nome: `Talhão ${n}`, area_ha: '', cultura, existente: false })

/**
 * Cadastro rápido da área da safra: produtor + propriedade numa tela só,
 * com a opção de já dividir em talhões.
 */
export default function PropriedadeForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const { concluir } = useVoltar()
  const [clienteId, setClienteId] = useState(qs.get('cliente') ?? '')
  const [produtor, setProdutor] = useState('')
  const [f, setF] = useState({ nome: '', municipio: '', uf: '', safra: safraAtual(), cultura: '', area_total_ha: '', lat: '', lng: '', observacoes: '' })
  const [dividir, setDividir] = useState(false)
  const [linhas, setLinhas] = useState<LinhaTalhao[]>([])
  const [removidos, setRemovidos] = useState<string[]>([])
  const [gpsMsg, setGpsMsg] = useState('')
  const [salvando, setSalvando] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  const clientes = useLiveQuery(async () => ativos(await db.clientes.orderBy('nome').toArray()), [])
  const cliente = clientes?.find((c) => c.id === clienteId)

  useEffect(() => {
    if (!id) return
    ;(async () => {
      const p = await db.propriedades.get(id)
      if (!p) return
      setClienteId(p.cliente_id)
      setF({
        nome: p.nome,
        municipio: p.municipio ?? '',
        uf: p.uf ?? '',
        safra: p.safra ?? '',
        cultura: p.cultura ?? '',
        area_total_ha: p.area_total_ha?.toString() ?? '',
        lat: p.lat?.toString() ?? '',
        lng: p.lng?.toString() ?? '',
        observacoes: p.observacoes ?? '',
      })
      const ts = ativos(await db.talhoes.where('propriedade_id').equals(id).toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
      if (ts.length) {
        setDividir(true)
        setLinhas(ts.map((t) => ({ id: t.id, nome: t.nome, area_ha: t.area_ha?.toString() ?? '', cultura: t.cultura ?? '', existente: true })))
      }
    })()
  }, [id])

  // Sugere município/UF do produtor escolhido
  useEffect(() => {
    if (id || !cliente) return
    setF((s) => ({ ...s, municipio: s.municipio || cliente.municipio || '', uf: s.uf || cliente.uf || '' }))
  }, [cliente, id])

  async function gps() {
    setGpsMsg('Buscando localização…')
    try {
      const p = await pegarGps()
      setF((s) => ({ ...s, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }))
      setGpsMsg(`Sede marcada (precisão de ${p.precisao} m).`)
    } catch (e) {
      setGpsMsg((e as Error).message)
    }
  }

  function ligarTalhoes() {
    const on = !dividir
    setDividir(on)
    if (on && linhas.length === 0) setLinhas([novaLinha(1, f.cultura), novaLinha(2, f.cultura)])
  }
  const mudaLinha = (lid: string, k: 'nome' | 'area_ha' | 'cultura', v: string) => setLinhas((ls) => ls.map((l) => (l.id === lid ? { ...l, [k]: v } : l)))
  function tirarLinha(l: LinhaTalhao) {
    setLinhas((ls) => ls.filter((x) => x.id !== l.id))
    if (l.existente) setRemovidos((r) => [...r, l.id])
  }

  const somaTalhoes = linhas.reduce((s, l) => s + (num(l.area_ha) ?? 0), 0)
  const produtorOk = !!clienteId
  const ok = produtorOk && f.nome.trim().length > 0

  const sugestoes = !clienteId && clientes ? clientes.filter((c) => !produtor.trim() || sem(`${c.nome} ${c.municipio ?? ''}`).includes(sem(produtor.trim()))).slice(0, 5) : []

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!ok || salvando) return
    setSalvando(true)
    const cid = clienteId
    const usarTalhoes = dividir && linhas.some((l) => l.nome.trim())
    const propId = await salvar<Propriedade>('propriedades', {
      id,
      cliente_id: cid,
      nome: f.nome.trim(),
      municipio: txt(f.municipio),
      uf: txt(f.uf),
      safra: txt(f.safra),
      cultura: txt(f.cultura),
      area_total_ha: num(f.area_total_ha) ?? (usarTalhoes && somaTalhoes ? somaTalhoes : null),
      lat: num(f.lat),
      lng: num(f.lng),
      observacoes: txt(f.observacoes),
    })
    if (dividir) {
      for (const l of linhas) {
        if (!l.nome.trim()) continue
        const antes = l.existente ? await db.talhoes.get(l.id) : undefined
        await salvar<Talhao>('talhoes', {
          id: l.id,
          propriedade_id: propId,
          nome: l.nome.trim(),
          area_ha: num(l.area_ha),
          cultura: txt(l.cultura) ?? txt(f.cultura),
          safra: txt(f.safra),
          lat: antes?.lat ?? null,
          lng: antes?.lng ?? null,
          observacoes: antes?.observacoes ?? null,
        })
      }
    }
    for (const r of removidos) await excluir('talhoes', r)
    concluir(`/propriedades/${propId}`)
  }

  const voltar = id ? `/propriedades/${id}` : qs.get('cliente') ? `/clientes/${qs.get('cliente')}` : '/areas'

  return (
    <form className="tela" onSubmit={enviar}>
      <TopoBranco titulo={id ? 'Editar área' : 'Nova área da safra'} sub={id ? undefined : 'Propriedade e, se quiser, os talhões'} voltar={voltar} />
      <div className="miolo form pilha">
        <div className="bloco">
          <span className="bloco-titulo">
            <b>Produtor</b>
            <small>Escolha um produtor cadastrado ou cadastre um novo</small>
          </span>
          {cliente ? (
            <div className="produtor-sel">
              <Avatar nome={cliente.nome} />
              <div>
                <b>{cliente.nome}</b>
                <small>{[cliente.municipio, cliente.uf].filter(Boolean).join(' - ') || 'Produtor cadastrado'}</small>
              </div>
              {!id && (
                <button type="button" className="botao peq claro" onClick={() => setClienteId('')}>
                  Trocar
                </button>
              )}
            </div>
          ) : (
            <>
              <label className="busca clara">
                <Icone nome="busca" tam={18} />
                <input value={produtor} onChange={(e) => setProdutor(e.target.value)} placeholder="Buscar produtor cadastrado" autoComplete="off" />
              </label>
              {sugestoes.length > 0 ? (
                <div className="sugestoes">
                  {sugestoes.map((c) => (
                    <button type="button" key={c.id} onClick={() => setClienteId(c.id)}>
                      <Avatar nome={c.nome} />
                      <span style={{ flex: 1 }}>
                        {c.nome}
                        {(c.municipio || c.status === 'prospect') && (
                          <small className="suave" style={{ display: 'block', fontWeight: 400, fontSize: 12.5 }}>
                            {[c.status === 'prospect' ? 'Prospect' : null, c.municipio].filter(Boolean).join(' · ')}
                          </small>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="dica" style={{ textAlign: 'left' }}>{produtor.trim() ? 'Nenhum produtor com esse nome.' : 'Nenhum produtor cadastrado ainda.'}</p>
              )}
              <Link to="/clientes/novo?volta=areas/nova" className="botao claro largo">
                <Icone nome="mais" tam={18} /> Cadastrar novo produtor
              </Link>
              <em className="obrig" style={{ fontSize: 12.5, color: 'var(--suave)', fontStyle: 'normal' }}>Obrigatório</em>
            </>
          )}
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Propriedade</b>
          </span>
          <Campo rotulo="Nome da fazenda ou sítio" valor={f.nome} onChange={set('nome')} obrigatorio />
          <div className="linha">
            <Campo rotulo="Município" valor={f.municipio} onChange={set('municipio')} />
            <EscolhaUF valor={f.uf} onChange={set('uf')} />
          </div>
          <div className="linha">
            <Campo rotulo="Safra" valor={f.safra} onChange={set('safra')} placeholder="2026/27" />
            <Campo rotulo="Área total (ha)" valor={f.area_total_ha} onChange={set('area_total_ha')} modo="decimal" placeholder={somaTalhoes ? somaTalhoes.toLocaleString('pt-BR') : ''} />
          </div>
          <span className="rotulo-solto">Cultura principal</span>
          <div className="pilulas">
            {CULTURAS.slice(0, 8).map((c) => (
              <button type="button" key={c} className={f.cultura === c ? 'on' : ''} onClick={() => setF((s) => ({ ...s, cultura: s.cultura === c ? '' : c }))}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="bloco">
          <button type="button" className={'interruptor' + (dividir ? ' on' : '')} onClick={ligarTalhoes} aria-pressed={dividir}>
            <div>
              <b>Dividir em talhões</b>
              <small>Opcional. Sem talhões, as visitas ficam na propriedade inteira.</small>
            </div>
            <i />
          </button>
          {dividir && (
            <>
              <div className="cab-talhao">
                <span>Talhão</span>
                <span>Área (ha)</span>
                <span>Cultura</span>
                <span />
              </div>
              {linhas.map((l) => (
                <div className="linha-talhao" key={l.id}>
                  <input aria-label="Nome do talhão" value={l.nome} onChange={(e) => mudaLinha(l.id, 'nome', e.target.value)} />
                  <input aria-label="Área em hectares" inputMode="decimal" value={l.area_ha} placeholder="0" onChange={(e) => mudaLinha(l.id, 'area_ha', e.target.value)} />
                  <select aria-label="Cultura" className={l.cultura ? '' : 'vazio-sel'} value={l.cultura} onChange={(e) => mudaLinha(l.id, 'cultura', e.target.value)}>
                    <option value="">—</option>
                    {[...new Set([...CULTURAS, ...(l.cultura ? [l.cultura] : [])])].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button type="button" aria-label="Remover talhão" onClick={() => tirarLinha(l)}>
                    <Icone nome="fechar" tam={16} />
                  </button>
                </div>
              ))}
              <div className="ceu-linha" style={{ justifyContent: 'space-between' }}>
                <button type="button" className="botao peq claro" onClick={() => setLinhas((ls) => [...ls, novaLinha(ls.length + 1, f.cultura)])}>
                  <Icone nome="mais" tam={16} /> Talhão
                </button>
                {somaTalhoes > 0 && <small className="num suave">Soma: {somaTalhoes.toLocaleString('pt-BR')} ha</small>}
              </div>
            </>
          )}
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Sede no mapa</b>
            <small>Avisa quando o check-in da visita estiver longe da fazenda</small>
          </span>
          <button type="button" className={'botao ' + (f.lat ? 'claro' : 'claro')} onClick={gps}>
            <Icone nome={f.lat ? 'check' : 'mira'} tam={18} /> {f.lat ? 'Sede marcada · marcar de novo' : 'Estou na sede, marcar aqui'}
          </button>
          {gpsMsg && <p className="dica">{gpsMsg}</p>}
        </div>
        <Complemento titulo="Observações" valor={f.observacoes} onChange={set('observacoes')} placeholder="Acesso, porteira, referências para chegar" />
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button className="botao largo" type="submit" disabled={!ok || salvando}>
            {salvando ? 'Salvando…' : id ? 'Salvar alterações' : dividir && linhas.length ? `Salvar área e ${linhas.length} ${linhas.length === 1 ? 'talhão' : 'talhões'}` : 'Salvar área'}
          </button>
        </div>
      </div>
    </form>
  )
}
