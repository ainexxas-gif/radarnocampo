import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { useLiveQuery } from 'dexie-react-hooks'
import { ativos, db, novoId, salvar, type AnaliseSolo as Analise, type CamadaSolo } from '../db'
import { excluirComDesfazer, useFecharNoVoltar } from '../avisos'
import { BotaoConfirmar, Campo, Complemento, EscolhaBusca, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { BotaoPdf } from '../components/BotaoPdf'
import { gerarPdfRecomendacao } from '../pdfRecomendacao'
import { hojeLocal, txt } from '../util'
import { lerLaudo, type AmostraLida, type LaudoLido } from '../leituraLaudo'
import { CAMADAS, CAMPOS_SOLO, PADRAO_CALAGEM, calagemAlCaMg, calagemSaturacao, classeK, classeP, fmt, gessagem, indices, kCorretiva, lerFormula, manutencaoDe, numero, pCorretiva, pManutencao, type ParamCalagem } from '../solo'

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
  const { concluir } = useVoltar()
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
  // Adubação: vazio = usa o valor calculado; digitado = vale o do consultor
  const [ad, setAd] = useState<Record<'cultura' | 'prod' | 'pc' | 'pm' | 'kc' | 'km' | 'formula', string | null>>({
    cultura: null, prod: null, pc: null, pm: null, kc: null, km: null, formula: null,
  })
  const setA = (k: keyof typeof ad) => (v: string) => setAd((s) => ({ ...s, [k]: v }))
  const [salvando, setSalvando] = useState(false)
  // Leitura automática do laudo pela foto
  const [lendo, setLendo] = useState(false)
  const [erroLeitura, setErroLeitura] = useState('')
  const [lidos, setLidos] = useState<Set<string>>(new Set())
  const [avisosLeitura, setAvisosLeitura] = useState<string[]>([])
  const [escolherAmostra, setEscolherAmostra] = useState<LaudoLido | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const idFixo = useRef(id ?? novoId())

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
      const a2 = (a.recomendacao?.adubacao ?? null) as Record<string, unknown> | null
      if (a2) {
        const t = (v: unknown) => (v == null ? null : String(v).replace('.', ','))
        setAd({ cultura: t(a2.cultura), prod: t(a2.prod_t_ha), pc: t(a2.p2o5_corretiva), pm: t(a2.p2o5_manutencao), kc: t(a2.k2o_corretiva), km: t(a2.k2o_manutencao), formula: t(a2.formula) })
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
  // Adubação
  const culturaAd = ad.cultura ?? cultura ?? 'Soja'
  const man = manutencaoDe(culturaAd)
  const prod = numero(ad.prod ?? '') ?? man.prod
  const argila = sup.argila ?? camadas['20-40'].argila
  const cP = modo === 'laudo' ? classeP(sup.p_mehlich, argila) : null
  const cK = modo === 'laudo' ? classeK(sup.k, argila) : null
  const auto = {
    pc: modo === 'laudo' ? pCorretiva(sup.p_mehlich, argila) : null,
    pm: pManutencao(cP, prod, man.p),
    kc: modo === 'laudo' ? kCorretiva(sup.k, argila) : null,
    km: Math.round(prod * man.k),
  }
  const val = (k: 'pc' | 'pm' | 'kc' | 'km') => (ad[k] != null ? numero(ad[k]!) : auto[k])
  const txtAd = (k: 'pc' | 'pm' | 'kc' | 'km') => ad[k] ?? (auto[k] == null ? '' : String(auto[k]))
  const p2o5 = (val('pc') ?? 0) + (val('pm') ?? 0)
  const k2o = (val('kc') ?? 0) + (val('km') ?? 0)
  const formula = lerFormula(ad.formula ?? '')
  const doseFormula = formula && formula.p > 0 ? Math.round(p2o5 / (formula.p / 100) / 10) * 10 : formula && formula.k > 0 ? Math.round(k2o / (formula.k / 100) / 10) * 10 : null
  const kDaFormula = formula && doseFormula ? (doseFormula * formula.k) / 100 : 0
  const kcl = formula && doseFormula ? Math.max(0, Math.round((k2o - kDaFormula) / 0.6 / 10) * 10) : null

  const ok = !!propId && (modo === 'laudo' ? preenchidos > 0 : dCal != null || dGes != null || p2o5 > 0)

  const setValor = (chave: string) => (v: string) => {
    setTextos((s) => ({ ...s, [camada]: { ...s[camada], [chave]: v } }))
    setLidos((l) => {
      if (!l.has(camada + '.' + chave)) return l
      const n = new Set(l)
      n.delete(camada + '.' + chave)
      return n
    })
  }

  function aplicarLeitura(l: LaudoLido, a: AmostraLida) {
    const novos = paraTextos({})
    const marcados = new Set<string>()
    for (const c of a.camadas) {
      if (!novos[c.profundidade]) continue
      for (const f of CAMPOS_SOLO) {
        const v = c[f.chave]
        if (typeof v === 'number' && isFinite(v)) {
          novos[c.profundidade][f.chave] = String(v).replace('.', ',')
          marcados.add(c.profundidade + '.' + f.chave)
        }
      }
    }
    setTextos(novos)
    setLidos(marcados)
    if (l.laboratorio) setLab((x) => x || l.laboratorio!)
    if (a.identificacao) setIdent((x) => x || a.identificacao!)
    if (l.data_coleta && /^\d{4}-\d{2}-\d{2}$/.test(l.data_coleta)) setDataColeta(l.data_coleta)
    setAvisosLeitura(l.avisos ?? [])
    setCamada('0-20')
    setEscolherAmostra(null)
  }

  async function lerArquivo(f: File | undefined) {
    if (!f) return
    setErroLeitura('')
    setLendo(true)
    try {
      const r = await lerLaudo(f)
      if ('erro' in r) return setErroLeitura(r.erro)
      const comDados = r.amostras.filter((a) => a.camadas.length)
      if (!comDados.length) return setErroLeitura('Não encontrei números de análise nessa imagem. Tente uma foto mais de perto, reta e com boa luz.')
      if (comDados.length === 1) aplicarLeitura(r, comDados[0])
      else setEscolherAmostra({ ...r, amostras: comDados })
    } catch {
      setErroLeitura('Não foi possível ler agora. Tente de novo.')
    } finally {
      setLendo(false)
      if (arquivoRef.current) arquivoRef.current.value = ''
    }
  }

  async function gravar(navegar = true) {
    if (!ok || salvando || !prop) return
    if (navegar) setSalvando(true)
    const aid = await salvar<Analise>('analises_solo', {
      id: idFixo.current,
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
      adubacao: {
        cultura: culturaAd,
        prod_t_ha: prod,
        classe_p: cP,
        classe_k: cK,
        p2o5_corretiva: val('pc'),
        p2o5_manutencao: val('pm'),
        k2o_corretiva: val('kc'),
        k2o_manutencao: val('km'),
        p2o5_total: p2o5,
        k2o_total: k2o,
        formula: txt(ad.formula ?? ''),
        dose_formula_kg_ha: doseFormula,
        kcl_kg_ha: kcl,
      },
            }
          : {
              modo,
              calagem: { metodo: 'informado', nc_t_ha: dCal },
              gessagem: { indicado: (dGes ?? 0) > 0, motivo: 'Dose informada pelo consultor.', dose_kg_ha: dGes },
      adubacao: {
        cultura: culturaAd,
        prod_t_ha: prod,
        classe_p: cP,
        classe_k: cK,
        p2o5_corretiva: val('pc'),
        p2o5_manutencao: val('pm'),
        k2o_corretiva: val('kc'),
        k2o_manutencao: val('km'),
        p2o5_total: p2o5,
        k2o_total: k2o,
        formula: txt(ad.formula ?? ''),
        dose_formula_kg_ha: doseFormula,
        kcl_kg_ha: kcl,
      },
            },
      observacoes: txt(obs),
    })
    if (navegar) concluir(`/propriedades/${prop.id}?analise=${aid}`)
  }

  const total = (tha: number | null) => (tha != null && area ? `${fmt(tha * area, 1)} t na área (${fmt(area, 0)} ha)` : null)
  const voltar = prop ? `/propriedades/${prop.id}` : '/agronomica'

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
          <input ref={arquivoRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => lerArquivo(e.target.files?.[0])} />
          <button type="button" className="ler-laudo" onClick={() => arquivoRef.current?.click()} disabled={lendo}>
            <span className="ler-laudo-ico">{lendo ? <i className="girando" /> : <Icone nome="camera" tam={22} />}</span>
            <div>
              <b>{lendo ? 'Lendo o laudo…' : 'Ler laudo pela foto'}</b>
              <small>{lendo ? 'Leva uns segundos' : 'Foto ou PDF do laudo: o app preenche e você confere'}</small>
            </div>
          </button>
          {erroLeitura && <p className="alerta">{erroLeitura}</p>}
          {lidos.size > 0 && (
            <div className="lido-aviso">
              <b>
                <Icone nome="check" tam={16} /> {lidos.size} valores lidos da foto
              </b>
              <span>Confira os campos em verde, nas duas camadas, antes de salvar. Ao corrigir um valor, a marcação some.</span>
              {avisosLeitura.length > 0 && (
                <ul>
                  {avisosLeitura.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="segmento dois">
            {CAMADAS.map((k) => (
              <button type="button" key={k} className={camada === k ? 'ativo' : ''} onClick={() => setCamada(k)}>
                {k} cm
              </button>
            ))}
          </div>
          <div className="solo-grade">
            {CAMPOS_SOLO.map((f) => (
              <label key={f.chave} className={'campo solo-campo' + (lidos.has(camada + '.' + f.chave) ? ' lido' : '')}>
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


        <div className="bloco">
          <span className="bloco-titulo">
            <b>Adubação</b>
            <small>{modo === 'laudo' ? 'P e K pela Embrapa Cerrado' : 'Sugestão pela produtividade, ajuste à vontade'}</small>
          </span>
          <div className="linha">
            <Campo rotulo="Cultura" valor={culturaAd} onChange={setA('cultura')} />
            <Campo rotulo="Produtividade (t/ha)" valor={ad.prod ?? String(man.prod)} onChange={setA('prod')} modo="decimal" />
          </div>
          {modo === 'laudo' && (cP || cK) && (
            <div className="cv-chips">
              {cP && <span className={'chip ' + (/baixo|Médio/.test(cP) ? 'ambar' : 'sinal')}>P {cP.toLowerCase()}</span>}
              {cK && <span className={'chip ' + (cK === 'Bom' ? 'sinal' : 'ambar')}>K {cK.toLowerCase()}</span>}
            </div>
          )}
          <div className="linha">
            <Campo rotulo="P₂O₅ corretiva (kg/ha)" valor={txtAd('pc')} onChange={setA('pc')} modo="decimal" placeholder="0" />
            <Campo rotulo="P₂O₅ manutenção (kg/ha)" valor={txtAd('pm')} onChange={setA('pm')} modo="decimal" placeholder="0" />
          </div>
          <div className="linha">
            <Campo rotulo="K₂O corretiva (kg/ha)" valor={txtAd('kc')} onChange={setA('kc')} modo="decimal" placeholder="0" />
            <Campo rotulo="K₂O manutenção (kg/ha)" valor={txtAd('km')} onChange={setA('km')} modo="decimal" placeholder="0" />
          </div>
          <Campo rotulo="Fórmula do adubo (opcional)" valor={ad.formula ?? ''} onChange={setA('formula')} placeholder="Ex.: 02-20-18" dica="O app calcula a dose do adubo e o complemento de cloreto de potássio" />
          <div className="reco">
            <div className="reco-dose">
              <small>Total por hectare</small>
              <b className="num">{fmt(p2o5, 0)} kg P₂O₅ · {fmt(k2o, 0)} kg K₂O</b>
              {formula && doseFormula ? (
                <span>
                  {fmt(doseFormula, 0)} kg/ha de {ad.formula}
                  {kcl ? ` + ${fmt(kcl, 0)} kg/ha de KCl` : ''}
                  {area ? ` · ${fmt((doseFormula * area) / 1000, 1)} t${kcl ? ` + ${fmt((kcl * area) / 1000, 1)} t KCl` : ''} na área` : ''}
                </span>
              ) : null}
            </div>
            {modo === 'laudo' && (
              <p className="reco-nota">
                Corretiva de P sobe o teor até o nível crítico pela argila. Manutenção = produtividade × {fmt(man.p, 0)} kg P₂O₅ e {fmt(man.k, 0)} kg K₂O por tonelada
                {cP === 'Alto' ? ' (P alto: 2/3 da dose)' : cP === 'Muito alto' ? ' (P muito alto: sem P)' : ''}.
              </p>
            )}
          </div>
        </div>

        <p className="dica">Os valores padrão seguem a Embrapa Cerrado e você pode mudar qualquer um.</p>

        <Complemento titulo="Observação" sub="Opcional" valor={obs} onChange={setObs} placeholder="Ex.: amostra composta de 20 pontos" />
        {ok && <BotaoPdf rotulo="Gerar PDF para o produtor" antes={() => gravar(false)} gerar={(ex) => gerarPdfRecomendacao(idFixo.current, ex)} />}
        {id && (
          <BotaoConfirmar
            rotulo="Excluir análise"
            onConfirmar={async () => {
              await excluirComDesfazer('analises_solo', id, 'Análise excluída.')
              concluir(voltar)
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
      {escolherAmostra && <EscolherAmostra laudo={escolherAmostra} onEscolher={(a) => aplicarLeitura(escolherAmostra, a)} onFechar={() => setEscolherAmostra(null)} />}
    </form>
  )
}

/** O laudo tinha várias amostras: a pessoa escolhe qual é desta área. */
function EscolherAmostra({ laudo, onEscolher, onFechar }: { laudo: LaudoLido; onEscolher: (a: AmostraLida) => void; onFechar: () => void }) {
  useFecharNoVoltar(true, onFechar)
  return (
    <div className="folha-fundo" onClick={onFechar}>
      <div className="folha" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <i className="folha-alca" />
        <b>Qual amostra é desta área?</b>
        <p>O laudo tem {laudo.amostras.length} amostras. Escolha uma; para as outras, faça uma recomendação para cada área.</p>
        <div className="pilha">
          {laudo.amostras.map((a, i) => {
            const sup = a.camadas.find((c) => c.profundidade === '0-20')
            return (
              <button key={i} type="button" className="linha-acao" style={{ width: '100%', cursor: 'pointer' }} onClick={() => onEscolher(a)}>
                <Icone nome="regua" tam={18} />
                <span style={{ textAlign: 'left' }}>
                  <b>{a.identificacao || `Amostra ${i + 1}`}</b>
                  <small style={{ display: 'block', color: 'var(--suave)' }}>
                    {a.camadas.map((c) => c.profundidade + ' cm').join(' e ')}
                    {sup?.argila != null ? ` · argila ${String(sup.argila).replace('.', ',')}%` : ''}
                  </small>
                </span>
                <Icone nome="seta" tam={18} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
