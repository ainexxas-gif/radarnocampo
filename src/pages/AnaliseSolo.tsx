import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, excluir, novoId, salvar, type AnaliseSolo as Analise, type CamadaSolo } from '../db'
import { BotaoConfirmar, Campo, Complemento, EscolhaBusca, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { hojeLocal, txt } from '../util'
import { CAMADAS, CAMPOS_SOLO, PADRAO_CALAGEM, calagemAlCaMg, calagemSaturacao, fmt, gessagem, indices, numero, type ParamCalagem } from '../solo'

type Textos = Record<string, Record<string, string>>

const paraTextos = (c: Record<string, CamadaSolo>): Textos =>
  Object.fromEntries(
    CAMADAS.map((k) => [k, Object.fromEntries(CAMPOS_SOLO.map((f) => [f.chave, c[k]?.[f.chave] == null ? '' : String(c[k]![f.chave]).replace('.', ',')]))]),
  )
const paraNumeros = (t: Textos): Record<string, CamadaSolo> =>
  Object.fromEntries(CAMADAS.map((k) => [k, Object.fromEntries(CAMPOS_SOLO.map((f) => [f.chave, numero(t[k]?.[f.chave] ?? '')]))]))

/**
 * Lançar a análise de solo de uma área ou talhão (camadas 0-20 e 20-40).
 * O app calcula CTC, V% e m% e já mostra a calagem e a gessagem sugeridas.
 */
export default function AnaliseSoloForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const [propId, setPropId] = useState(qs.get('propriedade') ?? '')
  const [talhaoId, setTalhaoId] = useState(qs.get('talhao') ?? '')
  const [dataColeta, setDataColeta] = useState(hojeLocal())
  const [lab, setLab] = useState('')
  const [ident, setIdent] = useState('')
  const [obs, setObs] = useState('')
  const [camada, setCamada] = useState<(typeof CAMADAS)[number]>('0-20')
  const [textos, setTextos] = useState<Textos>(paraTextos({}))
  const [param, setParam] = useState<Record<keyof ParamCalagem, string>>({
    v_alvo: String(PADRAO_CALAGEM.v_alvo),
    prnt: String(PADRAO_CALAGEM.prnt),
    profundidade: String(PADRAO_CALAGEM.profundidade),
  })
  const [modo, setModo] = useState<'laudo' | 'direto'>('laudo')
  const [fatorGesso, setFatorGesso] = useState('50')
  const [doseCal, setDoseCal] = useState('')
  const [doseGes, setDoseGes] = useState('')
  const [salvando, setSalvando] = useState(false)

  const base = useLiveQuery(async () => {
    const props = ativos(await db.propriedades.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const talhoes = ativos(await db.talhoes.toArray())
    const clientes = await db.clientes.toArray()
    return { props, talhoes, clientes }
  }, [])

  // Veio de um talhão: descobre a propriedade
  useEffect(() => {
    if (!base || propId || !talhaoId) return
    const t = base.talhoes.find((x) => x.id === talhaoId)
    if (t) setPropId(t.propriedade_id)
  }, [base, propId, talhaoId])

  // Editar
  useEffect(() => {
    if (!id) return
    db.analises_solo.get(id).then((a) => {
      if (!a) return
      setPropId(a.propriedade_id)
      setTalhaoId(a.talhao_id ?? '')
      setDataColeta(a.data_coleta ?? hojeLocal())
      setLab(a.laboratorio ?? '')
      setIdent(a.identificacao ?? '')
      setObs(a.observacoes ?? '')
      setTextos(paraTextos(a.camadas ?? {}))
      const cal = (a.recomendacao?.calagem ?? {}) as Partial<ParamCalagem> & { nc_t_ha?: number | null }
      const ges = (a.recomendacao?.gessagem ?? {}) as { fator?: number; dose_kg_ha?: number | null }
      if (a.recomendacao?.modo === 'direto') {
        setModo('direto')
        setDoseCal(cal.nc_t_ha == null ? '' : String(cal.nc_t_ha).replace('.', ','))
        setDoseGes(ges.dose_kg_ha == null ? '' : String(ges.dose_kg_ha).replace('.', ','))
      }
      if (ges.fator) setFatorGesso(String(ges.fator).replace('.', ','))
      setParam({
        v_alvo: String(cal.v_alvo ?? PADRAO_CALAGEM.v_alvo),
        prnt: String(cal.prnt ?? PADRAO_CALAGEM.prnt),
        profundidade: String(cal.profundidade ?? PADRAO_CALAGEM.profundidade),
      })
    })
  }, [id])

  const prop = base?.props.find((p) => p.id === propId)
  const talhoesProp = base?.talhoes.filter((t) => t.propriedade_id === propId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })) ?? []
  const talhao = talhoesProp.find((t) => t.id === talhaoId)
  const area = talhao ? talhao.area_ha : prop?.area_total_ha
  const cultura = talhao?.cultura ?? prop?.cultura ?? null

  const camadas = useMemo(() => paraNumeros(textos), [textos])
  const p: ParamCalagem = {
    v_alvo: numero(param.v_alvo) ?? PADRAO_CALAGEM.v_alvo,
    prnt: numero(param.prnt) ?? PADRAO_CALAGEM.prnt,
    profundidade: numero(param.profundidade) ?? PADRAO_CALAGEM.profundidade,
  }
  const sup = camadas['0-20']
  const iSup = indices(sup)
  const iSub = indices(camadas['20-40'])
  const ncV = calagemSaturacao(sup, p)
  const ncAl = calagemAlCaMg(sup, p)
  const fator = numero(fatorGesso) ?? 50
  const gesso = gessagem(camadas['20-40'], fator)
  const preenchidos = CAMPOS_SOLO.filter((f) => sup[f.chave] != null).length
  const dCal = numero(doseCal)
  const dGes = numero(doseGes)
  const ok = !!propId && (modo === 'laudo' ? preenchidos > 0 : dCal != null || dGes != null)

  const setValor = (chave: string) => (v: string) => setTextos((s) => ({ ...s, [camada]: { ...s[camada], [chave]: v } }))

  async function gravar() {
    if (!ok || salvando || !prop) return
    setSalvando(true)
    const aid = await salvar<Analise>('analises_solo', {
      id: id ?? novoId(),
      cliente_id: prop.cliente_id,
      propriedade_id: prop.id,
      talhao_id: talhaoId || null,
      safra: talhao?.safra ?? prop.safra ?? null,
      cultura,
      data_coleta: dataColeta || null,
      laboratorio: txt(lab),
      identificacao: txt(ident),
      camadas: modo === 'laudo' ? camadas : {},
      recomendacao:
        modo === 'laudo'
          ? {
              modo,
              calagem: { metodo: 'saturacao_bases', ...p, nc_t_ha: ncV, nc_alcamg_t_ha: ncAl },
              gessagem: { indicado: gesso.indicado, motivo: gesso.motivo, fator, dose_kg_ha: gesso.dose_kg },
            }
          : {
              modo,
              calagem: { metodo: 'informado', nc_t_ha: dCal },
              gessagem: { indicado: (dGes ?? 0) > 0, motivo: 'Dose informada pelo consultor.', dose_kg_ha: dGes },
            },
      observacoes: txt(obs),
    })
    nav(`/propriedades/${prop.id}?analise=${aid}`, { replace: true })
  }

  const total = (tha: number | null) => (tha != null && area ? `${fmt(tha * area, 1)} t na área (${fmt(area, 0)} ha)` : null)
  const voltar = prop ? `/propriedades/${prop.id}` : '/areas'

  return (
    <form
      className="tela"
      onSubmit={(e) => {
        e.preventDefault()
        gravar()
      }}
    >
      <TopoBranco titulo={id ? 'Editar recomendação' : 'Recomendação de correção'} sub="Calagem e gessagem da área" voltar={voltar} />
      <div className="miolo form pilha">
        <div className="bloco">
          <span className="bloco-titulo">
            <b>Onde foi coletada</b>
          </span>
          <EscolhaBusca
            rotulo="Propriedade"
            valor={propId}
            onChange={(v) => (setPropId(v), setTalhaoId(''))}
            placeholder="Escolher ou procurar fazenda"
            opcoes={(base?.props ?? []).map((x) => ({
              valor: x.id,
              rotulo: x.nome,
              sub: [base?.clientes.find((c) => c.id === x.cliente_id)?.nome, x.municipio].filter(Boolean).join(' · ') || undefined,
            }))}
            obrigatorio
          />
          {talhoesProp.length > 0 && (
            <div className="talhoes-op solto">
              <button type="button" className={!talhaoId ? 'on' : ''} onClick={() => setTalhaoId('')}>
                Propriedade inteira
              </button>
              {talhoesProp.map((t) => (
                <button type="button" key={t.id} className={talhaoId === t.id ? 'on' : ''} onClick={() => setTalhaoId(t.id)}>
                  {t.nome}
                </button>
              ))}
            </div>
          )}
          <div className="linha">
            <Campo rotulo="Data da coleta" valor={dataColeta} onChange={setDataColeta} tipo="date" />
            <Campo rotulo="Amostra / gleba" valor={ident} onChange={setIdent} placeholder="Ex.: A1" />
          </div>
          <Campo rotulo="Laboratório" valor={lab} onChange={setLab} placeholder="Opcional" />
        </div>

        <div className="segmento dois">
          <button type="button" className={modo === 'laudo' ? 'ativo' : ''} onClick={() => setModo('laudo')}>
            Calcular pelo laudo
          </button>
          <button type="button" className={modo === 'direto' ? 'ativo' : ''} onClick={() => setModo('direto')}>
            Digitar as doses
          </button>
        </div>

        {modo === 'direto' && (
          <div className="bloco">
            <span className="bloco-titulo">
              <b>Doses recomendadas</b>
              <small>O app calcula o total da área</small>
            </span>
            <div className="linha">
              <Campo rotulo="Calcário (t/ha)" valor={doseCal} onChange={setDoseCal} modo="decimal" placeholder="Ex.: 2,5" />
              <Campo rotulo="Gesso (kg/ha)" valor={doseGes} onChange={setDoseGes} modo="decimal" placeholder="Ex.: 1500" />
            </div>
            <div className="reco">
              <div className="reco-dose">
                <small>Total na área{area ? ` (${fmt(area, 0)} ha)` : ''}</small>
                <b className="num">{area ? `${fmt((dCal ?? 0) * area, 1)} t de calcário` : 'Cadastre a área em ha'}</b>
                {area && dGes ? <span>{fmt((dGes / 1000) * area, 1)} t de gesso</span> : null}
              </div>
            </div>
          </div>
        )}

        {modo === 'laudo' && (<>
        <div className="bloco">
          <span className="bloco-titulo">
            <b>Resultado do laudo</b>
            <small>{camada} cm</small>
          </span>
          <div className="segmento dois">
            {CAMADAS.map((k) => (
              <button type="button" key={k} className={camada === k ? 'ativo' : ''} onClick={() => setCamada(k)}>
                {k} cm
              </button>
            ))}
          </div>
          <div className="solo-grade">
            {CAMPOS_SOLO.map((f) => (
              <label key={f.chave} className="campo solo-campo">
                <span>{f.rotulo}</span>
                <div>
                  <input inputMode="decimal" value={textos[camada]?.[f.chave] ?? ''} onChange={(e) => setValor(f.chave)(e.target.value)} placeholder="—" />
                  {f.unidade && <i>{f.unidade}</i>}
                </div>
              </label>
            ))}
          </div>
          <div className="solo-indices">
            {(
              [
                ['CTC', fmt((camada === '0-20' ? iSup : iSub).ctc, 2), 'cmolc/dm³'],
                ['V%', fmt((camada === '0-20' ? iSup : iSub).v, 0), '%'],
                ['m%', fmt((camada === '0-20' ? iSup : iSub).m, 0), '%'],
                ['Ca/Mg', fmt((camada === '0-20' ? iSup : iSub).ca_mg, 1), ''],
              ] as const
            ).map(([r, v, u]) => (
              <div key={r}>
                <small>{r}</small>
                <b className="num">
                  {v}
                  {v !== '—' && u && <em> {u}</em>}
                </b>
              </div>
            ))}
          </div>
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Calagem</b>
            <small>Saturação por bases</small>
          </span>
          <div className="linha tres">
            <Campo rotulo="V% desejado" valor={param.v_alvo} onChange={(v) => setParam((s) => ({ ...s, v_alvo: v }))} modo="decimal" />
            <Campo rotulo="PRNT %" valor={param.prnt} onChange={(v) => setParam((s) => ({ ...s, prnt: v }))} modo="decimal" />
            <Campo rotulo="Prof. (cm)" valor={param.profundidade} onChange={(v) => setParam((s) => ({ ...s, profundidade: v }))} modo="decimal" />
          </div>
          <div className="reco">
            <div className="reco-dose">
              <small>Calcário</small>
              <b className="num">{ncV == null ? '—' : `${fmt(ncV, 2)} t/ha`}</b>
              {total(ncV) && <span>{total(ncV)}</span>}
            </div>
            <p className="reco-nota">
              {ncV == null
                ? 'Preencha Ca, Mg, K e H+Al da camada 0-20.'
                : `V% atual ${fmt(iSup.v, 0)}% → ${fmt(p.v_alvo, 0)}%. Pelo método Al e Ca+Mg (Embrapa Cerrado): ${ncAl == null ? '—' : fmt(ncAl, 2) + ' t/ha'}.`}
            </p>
          </div>
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Gessagem</b>
            <small>Camada 20-40</small>
          </span>
          <div className={'reco' + (gesso.indicado ? '' : ' neutra')}>
            <div className="reco-dose">
              <small>Gesso agrícola</small>
              <b className="num">{gesso.indicado ? (gesso.dose_kg == null ? 'Informe a argila' : `${fmt(gesso.dose_kg, 0)} kg/ha`) : 'Não indicado'}</b>
              {gesso.indicado && gesso.dose_kg != null && area ? <span>{fmt((gesso.dose_kg / 1000) * area, 1)} t na área</span> : null}
            </div>
            <p className="reco-nota">{gesso.motivo}{gesso.indicado ? ` Dose = ${fmt(fator, 0)} × % de argila.` : ''}</p>
          </div>
          <Campo rotulo="Fator do gesso (kg/ha por % de argila)" valor={fatorGesso} onChange={setFatorGesso} modo="decimal" dica="Embrapa Cerrado: 50 para culturas anuais" />
        </div>
        </>)}

        <p className="dica">Os valores padrão seguem a Embrapa Cerrado e você pode mudar qualquer um. A adubação (P e K por cultura) entra na próxima etapa.</p>

        <Complemento titulo="Observação" sub="Opcional" valor={obs} onChange={setObs} placeholder="Ex.: amostra composta de 20 pontos" />
        {id && (
          <BotaoConfirmar
            rotulo="Excluir análise"
            confirmar="Toque de novo para excluir"
            onConfirmar={async () => {
              await excluir('analises_solo', id)
              nav(voltar, { replace: true })
            }}
          />
        )}
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button type="submit" className="botao largo sinal" disabled={!ok || salvando}>
            <Icone nome="check" tam={18} /> Salvar análise
          </button>
        </div>
      </div>
    </form>
  )
}
