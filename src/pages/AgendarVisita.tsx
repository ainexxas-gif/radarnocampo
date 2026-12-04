import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, novoId, salvar, type TipoVisita, type Visita } from '../db'
import { excluirComDesfazer } from '../avisos'
import { BotaoConfirmar, Campo, Complemento, Escolha, EscolhaBusca, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { MODELOS } from '../relatorios'
import { hojeLocal, TIPOS_VISITA, txt } from '../util'

function proximaHora() {
  const d = new Date()
  d.setHours(d.getHours() + 1, 0, 0, 0)
  return `${String(d.getHours()).padStart(2, '0')}:00`
}

/**
 * Planejar a visita: data, hora prevista, cliente, propriedade inteira ou talhão, tipo,
 * assunto (visita técnica) e um lembrete. Ela vai para a agenda e, no dia, para o Início.
 */
export default function AgendarVisita() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const { concluir } = useVoltar()
  const [f, setF] = useState({
    data: qs.get('data') ?? hojeLocal(),
    hora: proximaHora(),
    cliente_id: qs.get('cliente') ?? '',
    propriedade_id: qs.get('propriedade') ?? '',
    talhao_id: qs.get('talhao') ?? '',
    tipo: 'tecnica' as TipoVisita,
    assunto: '',
    nota: '',
  })
  const [salvando, setSalvando] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  const base = useLiveQuery(async () => {
    const clientes = ativos(await db.clientes.orderBy('nome').toArray())
    const props = ativos(await db.propriedades.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const talhoes = ativos(await db.talhoes.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    return { clientes, props, talhoes }
  }, [])

  // Editar um agendamento
  useEffect(() => {
    if (!id) return
    db.visitas.get(id).then((v) => {
      if (!v) return
      const d = new Date(v.data_hora)
      setF({
        data: hojeLocal(d),
        hora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
        cliente_id: v.cliente_id,
        propriedade_id: v.propriedade_id ?? '',
        talhao_id: v.talhao_id ?? '',
        tipo: v.tipo,
        assunto: v.assunto ?? '',
        nota: v.nota_agenda ?? '',
      })
    })
  }, [id])

  // Veio de um talhão ou de uma propriedade: completa o resto
  useEffect(() => {
    if (id || !base) return
    setF((s) => {
      let { propriedade_id, cliente_id } = s
      if (s.talhao_id && !propriedade_id) propriedade_id = base.talhoes.find((t) => t.id === s.talhao_id)?.propriedade_id ?? ''
      if (propriedade_id && !cliente_id) cliente_id = base.props.find((p) => p.id === propriedade_id)?.cliente_id ?? ''
      // cliente com uma só propriedade: já escolhe
      if (cliente_id && !propriedade_id) {
        const ps = base.props.filter((p) => p.cliente_id === cliente_id)
        if (ps.length === 1) propriedade_id = ps[0].id
      }
      return propriedade_id === s.propriedade_id && cliente_id === s.cliente_id ? s : { ...s, propriedade_id, cliente_id }
    })
  }, [base, id])

  const propsCli = base?.props.filter((p) => p.cliente_id === f.cliente_id) ?? []
  const talhoes = base?.talhoes.filter((t) => t.propriedade_id === f.propriedade_id) ?? []
  const ok = f.data && f.hora && f.cliente_id && f.propriedade_id && (f.tipo !== 'tecnica' || f.assunto)

  async function gravar(iniciarAgora: boolean) {
    if (!ok || salvando) return
    setSalvando(true)
    const quando = iniciarAgora ? new Date() : new Date(`${f.data}T${f.hora}:00`)
    const vid = await salvar<Visita>('visitas', {
      id: id ?? novoId(),
      status: 'agendada',
      cliente_id: f.cliente_id,
      propriedade_id: f.propriedade_id,
      talhao_id: txt(f.talhao_id),
      tipo: f.tipo,
      assunto: f.tipo === 'tecnica' ? txt(f.assunto) : null,
      nota_agenda: txt(f.nota),
      data_hora: quando.toISOString(),
      ...(id
        ? {}
        : {
            respostas: null,
            checkin_lat: null,
            checkin_lng: null,
            checkin_precisao_m: null,
            estadio: null,
            observacoes: null,
            recomendacoes: null,
            produtos_interesse: null,
            valor_estimado: null,
            proxima_visita: null,
          }),
    })
    if (iniciarAgora) nav(`/visitas/${vid}/executar`, { replace: true })
    else concluir(`/visitas/${vid}`)
  }

  async function apagar() {
    if (!id) return
    await excluirComDesfazer('visitas', id, 'Agendamento excluído.')
    concluir('/visitas')
  }

  const volta = `visitas/${id ? id + '/agendamento' : 'agendar'}`
  return (
    <form
      className="tela"
      onSubmit={(e) => {
        e.preventDefault()
        gravar(false)
      }}
    >
      <TopoBranco titulo={id ? 'Editar agendamento' : 'Agendar visita'} sub="Planeje agora, preencha o relatório no dia" voltar={id ? `/visitas/${id}` : '/visitas'} />
      <div className="miolo form pilha">
        <div className="linha">
          <Campo rotulo="Data" valor={f.data} onChange={set('data')} tipo="date" obrigatorio />
          <Campo rotulo="Hora prevista" valor={f.hora} onChange={set('hora')} tipo="time" obrigatorio />
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Cliente e local</b>
            <Link to={`/clientes/novo?volta=${volta}`} className="icone-quadrado peq" aria-label="Novo cliente" title="Novo cliente">
              <Icone nome="mais" tam={18} />
            </Link>
          </span>
          <EscolhaBusca
            rotulo="Cliente"
            valor={f.cliente_id}
            onChange={(v) => {
              const ps = base?.props.filter((p) => p.cliente_id === v) ?? []
              setF((s) => ({ ...s, cliente_id: v, propriedade_id: ps.length === 1 ? ps[0].id : '', talhao_id: '' }))
            }}
            placeholder="Escolher ou procurar cliente"
            opcoes={(base?.clientes ?? []).map((c) => ({
              valor: c.id,
              rotulo: c.nome,
              sub: [c.status === 'prospect' ? 'Prospect' : null, [c.municipio, c.uf].filter(Boolean).join(' - ')].filter(Boolean).join(' · ') || undefined,
            }))}
            obrigatorio
          />
          {f.cliente_id && propsCli.length === 0 && (
            <p className="alerta">
              Esse cliente ainda não tem área cadastrada. <Link to={`/areas/nova?cliente=${f.cliente_id}`}>Cadastrar área</Link>
            </p>
          )}
          {propsCli.length > 0 && (
            <Escolha
              rotulo="Propriedade"
              valor={f.propriedade_id}
              onChange={(v) => setF((s) => ({ ...s, propriedade_id: v, talhao_id: '' }))}
              vazio="Escolher propriedade"
              opcoes={propsCli.map((p) => ({ valor: p.id, rotulo: p.nome + (p.municipio ? ` · ${p.municipio}` : '') }))}
              obrigatorio
            />
          )}
          {f.propriedade_id && talhoes.length > 0 && (
            <>
              <span className="rotulo-solto">Onde dentro da propriedade?</span>
              <div className="talhoes-op solto">
                <button type="button" className={!f.talhao_id ? 'on' : ''} onClick={() => set('talhao_id')('')}>
                  Propriedade inteira
                </button>
                {talhoes.map((t) => (
                  <button type="button" key={t.id} className={f.talhao_id === t.id ? 'on' : ''} onClick={() => set('talhao_id')(t.id)}>
                    {t.nome}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Tipo de visita</b>
          </span>
          <div className="segmento">
            {(Object.keys(TIPOS_VISITA) as TipoVisita[]).map((t) => (
              <button type="button" key={t} className={f.tipo === t ? 'ativo' : ''} onClick={() => setF((s) => ({ ...s, tipo: t }))}>
                {TIPOS_VISITA[t]}
              </button>
            ))}
          </div>
          {f.tipo === 'tecnica' && (
            <Escolha
              rotulo="Assunto do relatório"
              valor={f.assunto}
              onChange={set('assunto')}
              vazio="Escolher assunto"
              opcoes={[...MODELOS.map((m) => ({ valor: m.id, rotulo: m.nome })), { valor: 'outro', rotulo: 'Outro assunto (relatório livre)' }]}
              obrigatorio
            />
          )}
        </div>

        <Complemento titulo="Observação" sub="Um lembrete para essa visita (opcional)" valor={f.nota} onChange={set('nota')} placeholder="Ex.: levar régua, conferir falha no talhão 3" />
        {id && <BotaoConfirmar rotulo="Excluir agendamento" onConfirmar={apagar} />}
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          {!id && (
            <button type="button" className="botao largo claro" disabled={!ok || salvando} onClick={() => gravar(true)}>
              <Icone nome="pin" tam={18} /> Já estou no local: iniciar agora
            </button>
          )}
          <button type="submit" className="botao largo sinal" disabled={!ok || salvando}>
            <Icone nome="calmais" tam={18} /> {id ? 'Salvar agendamento' : 'Agendar visita'}
          </button>
        </div>
      </div>
    </form>
  )
}
