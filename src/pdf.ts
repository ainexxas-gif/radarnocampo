import type { jsPDF } from 'jspdf'
import { ativos, db, fotoBlob, type Foto } from './db'
import { supabase } from './supabase'
import { modelo, textoValor, visivel, type Produto, type Respostas } from './relatorios'
import { TIPOS_VISITA } from './util'

/**
 * PDF da visita para mandar ao cliente. Gerado no próprio aparelho (funciona sem internet).
 * Layout: cabeçalho com assunto e marca, quadros do produtor e da área, dados da visita,
 * tabela do relatório, observações, fotos com data/hora/local e assinaturas.
 */

export const AZUL: [number, number, number] = [15, 45, 82]
export const VERDE: [number, number, number] = [22, 163, 138]
export const TEXTO: [number, number, number] = [16, 24, 40]
export const SUAVE: [number, number, number] = [102, 112, 133]
export const QUADRO: [number, number, number] = [240, 244, 250]
export const BORDA: [number, number, number] = [217, 226, 236]

export const L = 210
export const A = 297
export const M = 14
export const UTIL = L - M * 2
export const FIM = A - 18

export type ExtrasPdf = { consultor?: string; empresa?: string | null }
export type PdfPronto = { arquivo: File; nome: string }

export const dataBr = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
const horaBr = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h') + 'm'

/** Nome do arquivo: cliente + tipo de visita + data. */
export function nomeArquivoPdf(cliente: string, tipo: string, dataIso: string) {
  const d = dataBr(dataIso).replace(/\//g, '-')
  return `${cliente} - ${tipo} - ${d}.pdf`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export async function gerarPdfVisita(visitaId: string, extras: ExtrasPdf = {}): Promise<PdfPronto> {
  const v = await db.visitas.get(visitaId)
  if (!v) throw new Error('Visita não encontrada')
  const [cliente, prop, talhao, fotosTodas] = await Promise.all([
    db.clientes.get(v.cliente_id),
    v.propriedade_id ? db.propriedades.get(v.propriedade_id) : undefined,
    v.talhao_id ? db.talhoes.get(v.talhao_id) : undefined,
    db.fotos.where('visita_id').equals(v.id).toArray(),
  ])
  const fotos = ativos(fotosTodas).sort((a, b) => a.tirada_em.localeCompare(b.tirada_em))
  const mod = v.tipo === 'tecnica' ? modelo(v.assunto) : undefined
  const resp = (v.respostas as Respostas) ?? {}
  const tipoNome = mod ? mod.nome : 'Visita de ' + TIPOS_VISITA[v.tipo].toLowerCase()
  const cultura = talhao?.cultura || prop?.cultura || (typeof resp.cultura === 'string' ? resp.cultura : '')
  const safra = talhao?.safra || prop?.safra || ''
  const cidade = [prop?.municipio || cliente?.municipio, prop?.uf || cliente?.uf].filter(Boolean).join(' - ')

  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: nomeArquivoPdf(cliente?.nome ?? 'Cliente', tipoNome, v.data_hora).replace(/\.pdf$/, ''), creator: 'Radar no Campo' })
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
    const linhas = doc.splitTextToSize(valor || '-', larg - w) as string[]
    doc.text(linhas[0], x + w, yy)
    return linhas.length
  }
  const tituloSecao = (t: string) => {
    precisa(14)
    fonte(11.5, true)
    cor(TEXTO)
    doc.text(t, L / 2, y, { align: 'center' })
    y += 6
  }

  // ===== Cabeçalho =====
  fonte(9)
  cor(SUAVE)
  doc.text(`VISITA ${TIPOS_VISITA[v.tipo].toUpperCase()}`, M, y)
  fonte(16, true)
  cor(AZUL)
  const titulo = doc.splitTextToSize((mod?.nome ?? 'Relatório de visita').toUpperCase(), 120) as string[]
  doc.text(titulo, M, y + 7)
  y += 7 + (titulo.length - 1) * 6.5
  fonte(10.5)
  cor(SUAVE)
  doc.text([cultura, safra && `Safra ${safra}`].filter(Boolean).join('  |  ') || dataBr(v.data_hora), M, y + 6)
  marca(doc, L - M, 14)
  y += 13

  // ===== Quadros: produtor e área =====
  const hq = 25
  doc.setFillColor(...QUADRO)
  doc.roundedRect(M, y, 86, hq, 3, 3, 'F')
  doc.roundedRect(M + 90, y, UTIL - 90, hq, 3, 3, 'F')
  rotuloValor(M + 5, y + 7.5, 'Produtor:', cliente?.nome ?? '', 78)
  rotuloValor(M + 5, y + 13.5, 'CPF/CNPJ:', cliente?.cpf_cnpj ?? '', 78)
  rotuloValor(M + 5, y + 19.5, 'Telefone:', cliente?.telefone ?? '', 78)
  rotuloValor(M + 95, y + 7.5, 'Propriedade:', prop?.nome ?? '', UTIL - 100)
  rotuloValor(M + 95, y + 13.5, 'Talhão:', talhao ? `${talhao.nome}${talhao.area_ha ? ` · ${talhao.area_ha} ha` : ''}` : 'Área toda', UTIL - 100)
  rotuloValor(M + 95, y + 19.5, 'Cidade:', cidade, UTIL - 100)
  y += hq + 5

  // filetes
  doc.setLineWidth(0.6)
  doc.setDrawColor(...AZUL)
  doc.line(M, y, M + 86, y)
  doc.setDrawColor(...VERDE)
  doc.line(M, y + 1.3, M + 86, y + 1.3)
  doc.setLineWidth(0.35)
  doc.line(M, y + 2.6, L - M, y + 2.6)
  y += 10

  // ===== Dados da visita =====
  const tempo = v.checkin_em && v.checkout_em ? Math.round((+new Date(v.checkout_em) - +new Date(v.checkin_em)) / 60000) : null
  const esq: [string, string][] = [
    ['Consultor:', extras.consultor ?? ''],
    ['Empresa:', extras.empresa ?? ''],
    ['Data da visita:', `${dataBr(v.data_hora)} às ${horaBr(v.data_hora)}`],
  ]
  const dir: [string, string][] = [
    ['Check-in:', v.checkin_em ? `${horaBr(v.checkin_em)}${v.checkin_lat != null ? ` · ${v.checkin_lat.toFixed(5)}, ${v.checkin_lng?.toFixed(5)}` : ''}` : v.checkin_lat != null ? `${v.checkin_lat.toFixed(5)}, ${v.checkin_lng?.toFixed(5)}` : ''],
    ['Check-out:', v.checkout_em ? `${horaBr(v.checkout_em)}${v.checkout_lat != null ? ` · ${v.checkout_lat.toFixed(5)}, ${v.checkout_lng?.toFixed(5)}` : ''}` : ''],
    ['Tempo na visita:', tempo != null && tempo >= 0 ? (tempo >= 60 ? `${Math.floor(tempo / 60)} h ${tempo % 60} min` : `${tempo} min`) : ''],
  ]
  esq.filter(([, x]) => x).forEach(([r, x], i) => rotuloValor(M, y + i * 6, r, x, 90))
  dir.filter(([, x]) => x).forEach(([r, x], i) => rotuloValor(M + 104, y + i * 6, r, x, UTIL - 104))
  y += Math.max(esq.filter(([, x]) => x).length, dir.filter(([, x]) => x).length) * 6 + 6

  // ===== Relatório =====
  type Linha = { rotulo: string; valor: string; simnao?: boolean }
  const linhas: Linha[] = []
  const tabelasProdutos: { titulo: string; itens: Produto[]; comRec: boolean }[] = []
  if (mod) {
    for (const c of mod.campos.filter((c) => visivel(c, resp))) {
      if (c.tipo === 'produtos') {
        const itens = ((resp[c.id] as Produto[]) ?? []).filter((p) => p.produto || p.recomendacao)
        if (itens.length) tabelasProdutos.push({ titulo: c.rotulo, itens, comRec: !!c.comRecomendacao })
        continue
      }
      const t = textoValor(c, resp[c.id])
      if (t) linhas.push({ rotulo: c.rotulo.replace(/\?$/, ''), valor: t, simnao: c.tipo === 'simnao' })
    }
  } else {
    if (v.estadio) linhas.push({ rotulo: 'Estádio', valor: v.estadio })
    if (v.produtos_interesse) linhas.push({ rotulo: 'Produtos de interesse', valor: v.produtos_interesse })
    if (v.valor_estimado != null) linhas.push({ rotulo: 'Valor estimado', valor: v.valor_estimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) })
  }

  if (linhas.length) {
    tituloSecao('RELATÓRIO DA VISITA')
    const c1 = 76
    const c2 = UTIL - c1
    const cab = () => {
      doc.setFillColor(...QUADRO)
      doc.setDrawColor(...BORDA)
      doc.setLineWidth(0.25)
      doc.rect(M, y, UTIL, 8, 'FD')
      fonte(9, true)
      cor(TEXTO)
      doc.text('Item avaliado', M + 3, y + 5.3)
      doc.text('Resultado', M + c1 + 3, y + 5.3)
      doc.line(M + c1, y, M + c1, y + 8)
      y += 8
    }
    cab()
    for (const ln of linhas) {
      fonte(9.5)
      const r = doc.splitTextToSize(ln.rotulo, c1 - 6) as string[]
      const t = doc.splitTextToSize(ln.valor, c2 - (ln.simnao ? 14 : 6)) as string[]
      const h = Math.max(r.length, t.length) * 4.3 + 4
      if (precisa(h)) cab()
      doc.setDrawColor(...BORDA)
      doc.setLineWidth(0.25)
      doc.rect(M, y, UTIL, h)
      doc.line(M + c1, y, M + c1, y + h)
      cor(TEXTO)
      doc.text(r, M + 3, y + 5.6)
      if (ln.simnao) {
        const sim = ln.valor === 'Sim'
        selo(doc, M + c1 + 5, y + 4.6, sim)
        fonte(9.5, true)
        cor(sim ? VERDE : SUAVE)
        doc.text(t, M + c1 + 10, y + 5.6)
      } else {
        fonte(9.5, true)
        doc.text(t, M + c1 + 3, y + 5.6)
      }
      y += h
    }
    y += 8
  }

  for (const tp of tabelasProdutos) {
    tituloSecao(tp.titulo.toUpperCase())
    const cols = tp.comRec ? [70, 70, UTIL - 140] : [120, UTIL - 120]
    const nomes = tp.comRec ? ['Recomendação', 'Produto', 'Quantidade'] : ['Produto', 'Quantidade']
    const cabP = () => {
      doc.setFillColor(...QUADRO)
      doc.setDrawColor(...BORDA)
      doc.rect(M, y, UTIL, 8, 'FD')
      fonte(9, true)
      cor(TEXTO)
      let x = M
      nomes.forEach((n, i) => {
        doc.text(n, x + 3, y + 5.3)
        x += cols[i]
      })
      y += 8
    }
    cabP()
    for (const p of tp.itens) {
      const vals = tp.comRec ? [p.recomendacao ?? '', p.produto, p.quantidade] : [p.produto, p.quantidade]
      fonte(9.5)
      const quebras = vals.map((x, i) => doc.splitTextToSize(x || '-', cols[i] - 6) as string[])
      const h = Math.max(...quebras.map((q) => q.length)) * 4.3 + 4
      if (precisa(h)) cabP()
      doc.setDrawColor(...BORDA)
      doc.rect(M, y, UTIL, h)
      let x = M
      cor(TEXTO)
      quebras.forEach((q, i) => {
        if (i) doc.line(x, y, x, y + h)
        doc.text(q, x + 3, y + 5.6)
        x += cols[i]
      })
      y += h
    }
    y += 8
  }

  // ===== Observações e recomendações =====
  const blocos: [string, string | null][] = [
    [mod ? 'OBSERVAÇÕES' : 'OBSERVAÇÕES', v.observacoes],
    ['RECOMENDAÇÕES', v.recomendacoes],
    ['PRÓXIMA VISITA', v.proxima_visita ? dataBr(v.proxima_visita + (v.proxima_visita.length === 10 ? 'T12:00:00' : '')) : null],
  ]
  for (const [t, txt] of blocos) {
    if (!txt) continue
    fonte(10)
    const corpo = doc.splitTextToSize(txt, UTIL) as string[]
    precisa(12 + Math.min(corpo.length, 6) * 4.8)
    fonte(10.5, true)
    cor(TEXTO)
    doc.text(t, M, y)
    y += 6
    fonte(10)
    cor(SUAVE)
    for (const l of corpo) {
      precisa(5)
      doc.text(l, M, y)
      y += 4.8
    }
    y += 5
  }

  // ===== Fotos =====
  if (fotos.length) {
    const local = [talhao?.nome ?? prop?.nome, cidade].filter(Boolean).join(' · ')
    const larg = (UTIL - 2 * 6) / 3
    const altImg = 62
    const altItem = altImg + 15
    if (precisa(10 + altItem)) {
      /* página nova */
    }
    tituloSecao('ANEXOS DA VISITA')
    y += 2
    let col = 0
    for (const f of fotos) {
      if (col === 0 && precisa(altItem)) col = 0
      const x = M + col * (larg + 6)
      doc.setFillColor(...QUADRO)
      doc.setDrawColor(...BORDA)
      doc.setLineWidth(0.25)
      doc.roundedRect(x, y, larg, altImg, 2.5, 2.5, 'FD')
      const img = await lerFoto(f)
      if (img) {
        const esc = Math.min(larg / img.w, altImg / img.h)
        const w = img.w * esc
        const h = img.h * esc
        doc.addImage(img.dados, 'JPEG', x + (larg - w) / 2, y + (altImg - h) / 2, w, h, undefined, 'FAST')
      } else {
        fonte(8)
        cor(SUAVE)
        doc.text('Foto indisponível', x + larg / 2, y + altImg / 2, { align: 'center' })
      }
      fonte(8)
      cor(TEXTO)
      const yy = y + altImg + 4.5
      doc.text(dataBr(f.tirada_em), x, yy)
      doc.text(horaBr(f.tirada_em), x, yy + 4)
      cor(SUAVE)
      doc.text(f.lat != null && f.lng != null ? `${f.lat.toFixed(6)}, ${f.lng.toFixed(6)}` : 'Sem GPS', x + larg, yy, { align: 'right' })
      const lc = doc.splitTextToSize(local || ' ', larg * 0.62) as string[]
      doc.text(lc[0], x + larg, yy + 4, { align: 'right' })
      col++
      if (col === 3) {
        col = 0
        y += altItem + 4
      }
    }
    if (col) y += altItem + 4
  }

  // ===== Termo e assinaturas =====
  precisa(42)
  y += 4
  fonte(8.5)
  cor(TEXTO)
  const termo = doc.splitTextToSize(
    'As observações e recomendações deste relatório refletem as condições encontradas na data e hora da visita, registradas com localização por GPS. A adoção das práticas recomendadas e o manejo da lavoura são de responsabilidade do produtor.',
    UTIL,
  ) as string[]
  doc.text(termo, M, y, { align: 'justify', maxWidth: UTIL })
  y += termo.length * 4 + 20
  fonte(9, true)
  doc.text('DATA', M, y)
  fonte(9)
  doc.text(dataBr(v.data_hora), M, y + 4.5)
  doc.setDrawColor(...TEXTO)
  doc.setLineWidth(0.25)
  const ass = ['Produtor', 'Consultor']
  const la = 60
  ass.forEach((n, i) => {
    const x = L - M - la - (ass.length - 1 - i) * (la + 12)
    doc.line(x, y, x + la, y)
    doc.text(n, x + la / 2, y + 4.5, { align: 'center' })
  })

  // ===== Rodapé em todas as páginas =====
  const total = doc.getNumberOfPages()
  const gerado = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.setDrawColor(...BORDA)
    doc.setLineWidth(0.25)
    doc.line(M, A - 12, L - M, A - 12)
    fonte(7.5)
    cor(SUAVE)
    doc.text(`Radar no Campo · relatório gerado em ${gerado}`, M, A - 8)
    doc.text(`Página ${i} de ${total}`, L - M, A - 8, { align: 'right' })
  }

  const nome = nomeArquivoPdf(cliente?.nome ?? 'Cliente', tipoNome, v.data_hora)
  const blob = doc.output('blob')
  return { arquivo: new File([blob], nome, { type: 'application/pdf' }), nome }
}

/** Marca do Radar no Campo no canto direito do cabeçalho (desenhada em vetor). */
export function marca(doc: jsPDF, direita: number, topo: number) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  const w = doc.getTextWidth('Radar no Campo')
  doc.setFontSize(7)
  const w2 = doc.getTextWidth('APP DO CONSULTOR AGRONÔMICO')
  doc.setFontSize(14)
  const cx = direita - Math.max(w, w2) - 8
  const cy = topo + 1.5
  doc.setDrawColor(...AZUL)
  doc.setLineWidth(1.1)
  doc.circle(cx, cy, 5, 'S')
  doc.setLineWidth(0.8)
  doc.circle(cx, cy, 2.7, 'S')
  doc.setFillColor(...AZUL)
  doc.circle(cx, cy, 0.9, 'F')
  doc.setFillColor(...VERDE)
  doc.circle(cx + 2.5, cy - 2.9, 1.1, 'F')
  doc.setTextColor(...AZUL)
  doc.text('Radar no Campo', direita, cy + 1.3, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...VERDE)
  doc.text('APP DO CONSULTOR AGRONÔMICO', direita, cy + 5.6, { align: 'right' })
}

/** Selo de Sim (círculo verde com check) ou Não (quadrado vazio), como no modelo. */
function selo(doc: jsPDF, x: number, y: number, sim: boolean) {
  if (sim) {
    doc.setFillColor(...VERDE)
    doc.circle(x, y, 2.2, 'F')
    doc.setDrawColor(255, 255, 255)
    doc.setLineWidth(0.55)
    doc.line(x - 1.1, y, x - 0.3, y + 0.9)
    doc.line(x - 0.3, y + 0.9, x + 1.2, y - 0.9)
  } else {
    doc.setDrawColor(...BORDA)
    doc.setLineWidth(0.4)
    doc.roundedRect(x - 2, y - 2, 4, 4, 0.8, 0.8, 'S')
  }
}

async function lerFoto(f: Foto): Promise<{ dados: Uint8Array; w: number; h: number } | null> {
  let blob: Blob | undefined
  try {
    const local = fotoBlob(f)
    if (local) blob = new Blob([await local.arrayBuffer()], { type: 'image/jpeg' })
  } catch {
    blob = undefined
  }
  if (!blob && f.caminho) {
    try {
      const { data } = (await supabase()?.storage.from('fotos').download(f.caminho)) ?? {}
      if (data) blob = data
    } catch {
      /* sem internet */
    }
  }
  if (!blob) return null
  try {
    const bmp = await createImageBitmap(blob)
    const r = { w: bmp.width, h: bmp.height }
    bmp.close()
    return { dados: new Uint8Array(await blob.arrayBuffer()), ...r }
  } catch {
    return null
  }
}

/** Compartilha (WhatsApp, e-mail…) quando o aparelho permite; senão baixa o arquivo. */
export async function entregarPdf(p: PdfPronto, modo: 'compartilhar' | 'baixar') {
  if (modo === 'compartilhar' && navigator.canShare?.({ files: [p.arquivo] })) {
    try {
      await navigator.share({ files: [p.arquivo], title: p.nome.replace(/\.pdf$/, '') })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(p.arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = p.nome
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60000)
}

export const podeCompartilharArquivo = () => {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] })
  } catch {
    return false
  }
}
