/**
 * "Baixar Excel": gera um .xlsx de verdade, sem biblioteca externa.
 * Um .xlsx é um ZIP com alguns XML dentro; aqui o ZIP é montado sem compressão.
 */
export type Celula = string | number | null | undefined
export type Aba = { nome: string; colunas: string[]; linhas: Celula[][] }

const TABELA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
function crc32(b: Uint8Array) {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = TABELA_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function zip(arquivos: { nome: string; texto: string }[]): Blob {
  const enc = new TextEncoder()
  const partes: Uint8Array[] = []
  const central: Uint8Array[] = []
  let pos = 0
  for (const a of arquivos) {
    const nome = enc.encode(a.nome)
    const dados = enc.encode(a.texto)
    const crc = crc32(dados)
    const loc = new DataView(new ArrayBuffer(30))
    loc.setUint32(0, 0x04034b50, true)
    loc.setUint16(4, 20, true)
    loc.setUint16(6, 0x0800, true) // nomes em UTF-8
    loc.setUint32(14, crc, true)
    loc.setUint32(18, dados.length, true)
    loc.setUint32(22, dados.length, true)
    loc.setUint16(26, nome.length, true)
    partes.push(new Uint8Array(loc.buffer), nome, dados)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true)
    cen.setUint16(4, 20, true)
    cen.setUint16(6, 20, true)
    cen.setUint16(8, 0x0800, true)
    cen.setUint32(16, crc, true)
    cen.setUint32(20, dados.length, true)
    cen.setUint32(24, dados.length, true)
    cen.setUint16(28, nome.length, true)
    cen.setUint32(42, pos, true)
    central.push(new Uint8Array(cen.buffer), nome)
    pos += 30 + nome.length + dados.length
  }
  const tamCentral = central.reduce((s, b) => s + b.length, 0)
  const fim = new DataView(new ArrayBuffer(22))
  fim.setUint32(0, 0x06054b50, true)
  fim.setUint16(8, arquivos.length, true)
  fim.setUint16(10, arquivos.length, true)
  fim.setUint32(12, tamCentral, true)
  fim.setUint32(16, pos, true)
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

// eslint-disable-next-line no-control-regex
const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(CONTROLE, '')
const letra = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)))
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const NS = 'http://schemas.openxmlformats.org'

function planilha(a: Aba) {
  const larg = a.colunas.map((c, i) => Math.min(60, Math.max(c.length + 2, ...a.linhas.slice(0, 300).map((l) => String(l[i] ?? '').length + 2))))
  const cel = (v: Celula, ref: string, s: number) => {
    if (v == null || v === '') return ''
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`
    return `<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`
  }
  const linhas = [a.colunas, ...a.linhas].map((l, r) => `<row r="${r + 1}">${l.map((v, c) => cel(v, letra(c) + (r + 1), r === 0 ? 1 : 0)).join('')}</row>`).join('')
  const filtro = a.linhas.length ? `<autoFilter ref="A1:${letra(a.colunas.length - 1)}${a.linhas.length + 1}"/>` : ''
  return (
    XML +
    `<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${linhas}</sheetData>${filtro}</worksheet>`
  )
}

export function montarExcel(abas: Aba[]): Blob {
  const usados = new Set<string>()
  const nomes = abas.map((a) => {
    const base = a.nome.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Aba'
    let n = base
    for (let i = 2; usados.has(n.toLowerCase()); i++) n = base.slice(0, 28) + ' ' + i
    usados.add(n.toLowerCase())
    return n
  })
  const tipos =
    XML +
    `<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
    `</Types>`
  const rels = XML + `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  const livro =
    XML +
    `<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>` +
    nomes.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    `</sheets></workbook>`
  const livroRels =
    XML +
    `<Relationships xmlns="${NS}/package/2006/relationships">` +
    abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rId${abas.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  const estilos =
    XML +
    `<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>` +
    `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F2D52"/></patternFill></fill></fills>` +
    `<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  return zip([
    { nome: '[Content_Types].xml', texto: tipos },
    { nome: '_rels/.rels', texto: rels },
    { nome: 'xl/workbook.xml', texto: livro },
    { nome: 'xl/_rels/workbook.xml.rels', texto: livroRels },
    { nome: 'xl/styles.xml', texto: estilos },
    ...abas.map((a, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, texto: planilha(a) })),
  ])
}

export function baixarArquivo(blob: Blob, nome: string) {
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 30000)
}

export const dataArquivo = () => new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')
