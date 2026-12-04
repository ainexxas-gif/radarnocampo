import { db } from './db'
import { A, AZUL, BORDA, FIM, L, M, QUADRO, SUAVE, TEXTO, UTIL, VERDE, dataBr, marca, nomeArquivoPdf, type ExtrasPdf, type PdfPronto } from './pdf'
import { CAMADAS, CAMPOS_SOLO, fmt, indices } from './solo'

/**
 * PDF da recomendação de correção e adubação para o produtor, no mesmo estilo do PDF da visita:
 * cabeçalho, quadros do produtor e da área, resultado do laudo (quando houver),
 * tabela da recomendação com dose por hectare e total da área, observações e assinaturas.
 */
export async function gerarPdfRecomendacao(analiseId: string, extras: ExtrasPdf = {}): Promise<PdfPronto> {
  const a = await db.analises_solo.get(analiseId)
  if (!a) throw new Error('Recomendação não encontrada')
  const [cliente, prop, talhao] = await Promise.all([
    db.clientes.get(a.cliente_id),
    db.propriedades.get(a.propriedade_id),
    a.talhao_id ? db.talhoes.get(a.talhao_id) : undefined,
  ])
  const area = talhao ? talhao.area_ha : prop?.area_total_ha
  const r = (a.recomendacao ?? {}) as Record<string, Record<string, unknown> | string | undefined>
  const cal = (r.calagem ?? {}) as { nc_t_ha?: number | null; v_alvo?: number; prnt?: number; profundidade?: number; metodo?: string }
  const ges = (r.gessagem ?? {}) as { indicado?: boolean; dose_kg_ha?: number | null; motivo?: string }
  const ad = (r.adubacao ?? {}) as {
    cultura?: string
    prod_t_ha?: number
    classe_p?: string | null
    classe_k?: string | null
    p2o5_corretiva?: number | null
    p2o5_manutencao?: number | null
    k2o_corretiva?: number | null
    k2o_manutencao?: number | null
    formula?: string | null
    dose_formula_kg_ha?: number | null
    kcl_kg_ha?: number | null
  }
  const comLaudo = r.modo !== 'direto' && Object.keys(a.camadas ?? {}).length > 0
  const dataRef = a.data_coleta ? a.data_coleta + 'T12:00' : a.created_at
  const cidade = [prop?.municipio || cliente?.municipio, prop?.uf || cliente?.uf].filter(Boolean).join(' - ')
  const cultura = ad.cultura || a.cultura || talhao?.cultura || prop?.cultura || ''
  const safra = a.safra || talhao?.safra || prop?.safra || ''

  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const nome = nomeArquivoPdf(cliente?.nome ?? 'Cliente', 'Recomendação', new Date().toISOString())
  doc.setProperties({ title: nome.replace(/\.pdf$/, ''), creator: 'Radar no Campo' })
  let y = 16
  const cor = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2])
  const fonte = (tam: number, negrito = false) => {
    doc.setFont('helvetica', negrito ? 'bold' : 'normal')
    doc.setFontSize(tam)
  }
  const precisa = (h: number) => {
    if (y + h > FIM) {
      doc.addPage()
      y = 16
      return true
    }
    return false
  }
  const rotuloValor = (x: number, yy: number, rotulo: string, valor: string, larg: number) => {
    fonte(9.5, true)
    cor(TEXTO)
    doc.text(rotulo, x, yy)
    const w = doc.getTextWidth(rotulo + ' ')
    fonte(9.5)
    doc.text((doc.splitTextToSize(valor || '-', larg - w) as string[])[0], x + w, yy)
  }
  const tituloSecao = (t: string) => {
    precisa(16)
    fonte(11.5, true)
    cor(TEXTO)
    doc.text(t, L / 2, y, { align: 'center' })
    y += 6
  }
  /** Tabela simples com cabeçalho cinza; colunas com largura em mm e alinhamento. */
  const tabela = (cols: { t: string; w: number; dir?: boolean }[], linhas: string[][], destaque?: (i: number) => boolean) => {
    const cab = () => {
      doc.setFillColor(...QUADRO)
      doc.setDrawColor(...BORDA)
      doc.setLineWidth(0.25)
      doc.rect(M, y, UTIL, 8, 'FD')
      fonte(8.8, true)
      cor(TEXTO)
      let x = M
      cols.forEach((c) => {
        doc.text(c.t, c.dir ? x + c.w - 3 : x + 3, y + 5.3, { align: c.dir ? 'right' : 'left' })
        x += c.w
      })
      y += 8
    }
    cab()
    linhas.forEach((ln, i) => {
      fonte(9.2)
      const partes = ln.map((t, j) => doc.splitTextToSize(t || '-', cols[j].w - 6) as string[])
      const h = Math.max(...partes.map((p) => p.length)) * 4.2 + 4
      if (precisa(h)) cab()
      doc.setDrawColor(...BORDA)
      doc.setLineWidth(0.25)
      doc.rect(M, y, UTIL, h)
      let x = M
      partes.forEach((p, j) => {
        const c = cols[j]
        if (j) doc.line(x, y, x, y + h)
        fonte(9.2, j === 0 || (!!destaque?.(i) && j === 1))
        cor(j === 1 && destaque?.(i) ? VERDE : TEXTO)
        doc.text(p, c.dir ? x + c.w - 3 : x + 3, y + 5.5, { align: c.dir ? 'right' : 'left' })
        x += c.w
      })
      y += h
    })
    y += 7
  }

  // ===== Cabeçalho =====
  fonte(9)
  cor(SUAVE)
  doc.text(comLaudo ? 'RECOMENDAÇÃO COM BASE EM ANÁLISE DE SOLO' : 'RECOMENDAÇÃO TÉCNICA', M, y)
  fonte(16, true)
  cor(AZUL)
  doc.text(['CORREÇÃO DO SOLO', 'E ADUBAÇÃO'], M, y + 7)
  y += 13.5
  fonte(10.5)
  cor(SUAVE)
  doc.text([cultura, safra && `Safra ${safra}`].filter(Boolean).join('  |  ') || dataBr(dataRef), M, y + 6)
  marca(doc, L - M, 14)
  y += 13

  // ===== Quadros =====
  const hq = 25
  doc.setFillColor(...QUADRO)
  doc.roundedRect(M, y, 86, hq, 3, 3, 'F')
  doc.roundedRect(M + 90, y, UTIL - 90, hq, 3, 3, 'F')
  rotuloValor(M + 5, y + 7.5, 'Produtor:', cliente?.nome ?? '', 78)
  rotuloValor(M + 5, y + 13.5, 'CPF/CNPJ:', cliente?.cpf_cnpj ?? '', 78)
  rotuloValor(M + 5, y + 19.5, 'Telefone:', cliente?.telefone ?? '', 78)
  rotuloValor(M + 95, y + 7.5, 'Propriedade:', prop?.nome ?? '', UTIL - 100)
  rotuloValor(M + 95, y + 13.5, 'Talhão:', talhao ? talhao.nome : 'Área toda', UTIL - 100)
  rotuloValor(M + 95, y + 19.5, 'Área:', [area ? `${fmt(area, 0)} ha` : '', cidade].filter(Boolean).join(' · '), UTIL - 100)
  y += hq + 5
  doc.setLineWidth(0.6)
  doc.setDrawColor(...AZUL)
  doc.line(M, y, M + 86, y)
  doc.setDrawColor(...VERDE)
  doc.line(M, y + 1.3, M + 86, y + 1.3)
  doc.setLineWidth(0.35)
  doc.line(M, y + 2.6, L - M, y + 2.6)
  y += 10

  const esq: [string, string][] = [
    ['Consultor:', extras.consultor ?? ''],
    ['Empresa:', extras.empresa ?? ''],
    ['Data:', dataBr(new Date().toISOString())],
  ].filter(([, x]) => x) as [string, string][]
  const dir: [string, string][] = [
    ['Coleta da amostra:', a.data_coleta ? dataBr(dataRef) : ''],
    ['Laboratório:', a.laboratorio ?? ''],
    ['Amostra:', a.identificacao ?? ''],
  ].filter(([, x]) => x) as [string, string][]
  esq.forEach(([rr, x], i) => rotuloValor(M, y + i * 6, rr, x, 90))
  dir.forEach(([rr, x], i) => rotuloValor(M + 104, y + i * 6, rr, x, UTIL - 104))
  y += Math.max(esq.length, dir.length) * 6 + 6

  // ===== Laudo =====
  if (comLaudo) {
    tituloSecao('RESULTADO DA ANÁLISE DE SOLO')
    const linhas: string[][] = []
    for (const c of CAMPOS_SOLO) {
      const v = CAMADAS.map((k) => a.camadas[k]?.[c.chave])
      if (v.every((x) => x == null)) continue
      const casas = c.unidade.startsWith('cmolc') ? 2 : c.chave.startsWith('ph') ? 1 : 0
      linhas.push([semIndice(c.rotulo), c.unidade, ...v.map((x) => (x == null ? '-' : fmt(x, x % 1 && casas === 0 ? 1 : casas)))])
    }
    const ind = CAMADAS.map((k) => indices(a.camadas[k] ?? {}))
    linhas.push(['CTC a pH 7', 'cmolc/dm³', ...ind.map((i) => fmt(i.ctc, 2))])
    linhas.push(['Saturação por bases (V%)', '%', ...ind.map((i) => fmt(i.v, 0))])
    linhas.push(['Saturação por alumínio (m%)', '%', ...ind.map((i) => fmt(i.m, 0))])
    tabela(
      [
        { t: 'Atributo', w: 70 },
        { t: 'Unidade', w: 34 },
        { t: '0-20 cm', w: (UTIL - 104) / 2, dir: true },
        { t: '20-40 cm', w: (UTIL - 104) / 2, dir: true },
      ],
      linhas,
    )
  }

  // ===== Recomendação =====
  const tot = (porHa: number | null | undefined, divisor = 1, un = 't') =>
    porHa && area ? `${fmt((porHa / divisor) * area, 1)} ${un}` : '-'
  const recs: string[][] = []
  if (cal.nc_t_ha != null)
    recs.push([
      'Calcário',
      `${fmt(cal.nc_t_ha, 2)} t/ha`,
      tot(cal.nc_t_ha),
      cal.metodo === 'saturacao_bases' ? `Saturação por bases: V% ${fmt(cal.v_alvo ?? 60, 0)}%, PRNT ${fmt(cal.prnt ?? 85, 0)}%, ${fmt(cal.profundidade ?? 20, 0)} cm` : 'Dose definida pelo consultor',
    ])
  if (ges.indicado && ges.dose_kg_ha)
    recs.push(['Gesso agrícola', `${fmt(ges.dose_kg_ha, 0)} kg/ha`, tot(ges.dose_kg_ha, 1000), ges.motivo ?? ''])
  else if (comLaudo) recs.push(['Gesso agrícola', 'Não indicado', '-', ges.motivo ?? ''])
  const adub: [string, number | null | undefined, string][] = [
    ['P₂O₅ corretiva', ad.p2o5_corretiva, ad.classe_p ? `P ${ad.classe_p.toLowerCase()}` : ''],
    ['P₂O₅ manutenção', ad.p2o5_manutencao, ad.prod_t_ha ? `${cultura || 'Cultura'} ${fmt(ad.prod_t_ha, 1)} t/ha` : ''],
    ['K₂O corretiva', ad.k2o_corretiva, ad.classe_k ? `K ${ad.classe_k.toLowerCase()}` : ''],
    ['K₂O manutenção', ad.k2o_manutencao, ad.prod_t_ha ? `${cultura || 'Cultura'} ${fmt(ad.prod_t_ha, 1)} t/ha` : ''],
  ]
  for (const [n, v, o] of adub) if (v) recs.push([semIndice(n), `${fmt(v, 0)} kg/ha`, tot(v, 1000), o])
  if (ad.formula && ad.dose_formula_kg_ha) recs.push([`Adubo ${ad.formula}`, `${fmt(ad.dose_formula_kg_ha, 0)} kg/ha`, tot(ad.dose_formula_kg_ha, 1000), 'Dose para atender o P2O5'])
  if (ad.formula && ad.kcl_kg_ha) recs.push(['Cloreto de potássio (60% K2O)', `${fmt(ad.kcl_kg_ha, 0)} kg/ha`, tot(ad.kcl_kg_ha, 1000), 'Complemento de K2O'])

  if (recs.length) {
    tituloSecao('RECOMENDAÇÃO')
    tabela(
      [
        { t: 'Insumo', w: 52 },
        { t: 'Dose', w: 30, dir: true },
        { t: area ? `Total (${fmt(area, 0)} ha)` : 'Total na área', w: 32, dir: true },
        { t: 'Base do cálculo', w: UTIL - 114 },
      ],
      recs,
      () => true,
    )
  }

  // ===== Observações =====
  if (a.observacoes) {
    tituloSecao('OBSERVAÇÕES')
    fonte(9.5)
    cor(TEXTO)
    const t = doc.splitTextToSize(a.observacoes, UTIL) as string[]
    precisa(t.length * 4.5)
    doc.text(t, M, y)
    y += t.length * 4.5 + 6
  }

  // ===== Termo e assinaturas =====
  precisa(42)
  y += 2
  fonte(8.5)
  cor(TEXTO)
  const termo = doc.splitTextToSize(
    comLaudo
      ? 'Recomendação elaborada a partir do laudo de análise de solo informado, segundo critérios técnicos da Embrapa Cerrados, ajustados pelo consultor. As doses consideram a área cadastrada e devem ser revistas se houver mudança de cultura, produtividade esperada ou nova análise.'
      : 'Recomendação elaborada pelo consultor com base no histórico e nas condições da área. As doses consideram a área cadastrada e devem ser revistas se houver mudança de cultura ou de produtividade esperada.',
    UTIL,
  ) as string[]
  doc.text(termo, M, y, { align: 'justify', maxWidth: UTIL })
  y += termo.length * 4 + 20
  fonte(9, true)
  doc.text('DATA', M, y)
  fonte(9)
  doc.text(dataBr(new Date().toISOString()), M, y + 4.5)
  doc.setDrawColor(...TEXTO)
  doc.setLineWidth(0.25)
  const ass = ['Produtor', 'Consultor']
  const la = 60
  ass.forEach((n, i) => {
    const x = L - M - la - (ass.length - 1 - i) * (la + 12)
    doc.line(x, y, x + la, y)
    doc.text(n, x + la / 2, y + 4.5, { align: 'center' })
  })

  const total = doc.getNumberOfPages()
  const gerado = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.setDrawColor(...BORDA)
    doc.setLineWidth(0.25)
    doc.line(M, A - 12, L - M, A - 12)
    fonte(7.5)
    cor(SUAVE)
    doc.text(`Radar no Campo · recomendação gerada em ${gerado}`, M, A - 8)
    doc.text(`Página ${i} de ${total}`, L - M, A - 8, { align: 'right' })
  }
  const blob = doc.output('blob')
  return { arquivo: new File([blob], nome, { type: 'application/pdf' }), nome }
}

/** A fonte do PDF não tem índices (₂ ₅): escreve com números normais. */
function semIndice(t: string) {
  return t.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
}
