/**
 * Modelos de relatório da visita técnica, um por assunto.
 * Tudo é configuração: para criar ou mudar um relatório, edite só esta lista.
 * Tipos de campo:
 *   select   → lista de opções (caixa de seleção)
 *   opcoes   → botões lado a lado (2 a 4 opções)
 *   simnao   → Sim / Não
 *   multi    → marcar uma ou mais opções
 *   numero   → número (com unidade)
 *   texto    → texto curto
 *   data     → data (calcula dias após o plantio quando for a data do plantio)
 *   produtos → lista de produtos com quantidade (e recomendação, se pedir)
 *   diagnosticos → grupos (plantas daninhas, pragas, doenças), cada um com vários itens
 *   blocos   → tipos escolhidos (ex.: regulagem de adubo, calcário, sementes), cada um repetido por talhão
 *   talhao   → nome do talhão (sugere os talhões da propriedade)
 *   cadastro → seleção múltipla dos produtos cadastrados na aba Agronômica (ex.: adubos, variedades)
 * "se" mostra o campo só quando outro campo tiver um dos valores indicados.
 * "par" coloca o campo lado a lado com o seguinte.
 */
import { CULTURAS } from './util'
import type { CategoriaProduto } from './db'

export type TipoCampo = 'select' | 'opcoes' | 'simnao' | 'multi' | 'numero' | 'texto' | 'data' | 'produtos' | 'diagnosticos' | 'blocos' | 'talhao' | 'cadastro'
export interface Campo {
  id: string
  rotulo: string
  tipo: TipoCampo
  opcoes?: string[]
  unidade?: string
  dica?: string
  obrigatorio?: boolean
  se?: { campo: string; valores: string[] }
  par?: boolean
  comRecomendacao?: boolean
  /** cadastro: de qual grupo de produtos vêm as opções */
  fonte?: CategoriaProduto
  /** blocos: os tipos possíveis e os campos de cada um */
  blocos?: { id: string; nome: string; campos: Campo[] }[]
  /** blocos: um tipo só, sem a escolha no começo */
  fixo?: boolean
  /** texto/número: exemplo dentro do campo */
  exemplo?: string
}
export interface Modelo {
  id: string
  nome: string
  resumo: string
  icone: string
  campos: Campo[]
}

export type Produto = { recomendacao?: string; produto: string; quantidade: string }
export type Diagnostico = { grupo: string; itens: string[] }
export type Blocos = { tipos: string[]; itens: Record<string, Record<string, Valor>[]> }
export type Valor = string | string[] | Produto[] | Diagnostico[] | Blocos
export type Respostas = Record<string, Valor>

export const GRUPOS_DIAGNOSTICO: Record<string, string[]> = {
  'Plantas daninhas': ['Buva', 'Capim-amargoso', 'Capim-pé-de-galinha', 'Caruru', 'Corda-de-viola', 'Erva-quente', 'Leiteiro', 'Picão-preto', 'Tiririca', 'Trapoeraba', 'Milho tiguera'],
  Pragas: ['Ácaro', 'Cigarrinha', 'Lagarta-do-cartucho', 'Helicoverpa', 'Lagarta-falsa-medideira', 'Mosca-branca', 'Percevejo-marrom', 'Percevejo-barriga-verde', 'Pulgão', 'Tripes', 'Vaquinha', 'Nematoides'],
  Doenças: ['Antracnose', 'Ferrugem asiática', 'Mancha-alvo', 'Mancha-de-cercospora', 'Mofo-branco', 'Oídio', 'Enfezamentos', 'Cercosporiose', 'Mancha-branca', 'Podridão-de-colmo', 'Helmintosporiose'],
}

const ESTADO_NUTRICIONAL = ['Adequado', 'Deficiência leve', 'Deficiência severa', 'Excesso']
const TIPOS_APLICACAO = ['Herbicida', 'Inseticida', 'Fungicida', 'Fertilizante foliar', 'Biológico', 'Outro']

// Blocos que se repetem entre os relatórios
const talhao: Campo = { id: 'talhao', rotulo: 'Talhão', tipo: 'talhao', obrigatorio: true }
const complemento: Campo = { id: 'complemento', rotulo: 'Complemento', tipo: 'texto', exemplo: 'O que mais quiser registrar' }
const cultura: Campo = { id: 'cultura', rotulo: 'Cultura', tipo: 'select', opcoes: CULTURAS, obrigatorio: true }
const area: Campo = { id: 'area', rotulo: 'Área estimada', tipo: 'numero', unidade: 'ha', dica: 'Descreva em ha' }
const dataPlantio: Campo = { id: 'data_plantio', rotulo: 'Data do plantio', tipo: 'data' }
const dap: Campo = { id: 'dap', rotulo: 'Dias após plantio (DAP)', tipo: 'numero', par: true }
const estagio: Campo = { id: 'estagio', rotulo: 'Estágio fenológico', tipo: 'texto' }
const vigor: Campo = { id: 'vigor', rotulo: 'Vigor das plantas', tipo: 'opcoes', opcoes: ['Alto', 'Médio', 'Baixo'], obrigatorio: true }
const nutricional: Campo = { id: 'estado_nutricional', rotulo: 'Estado nutricional', tipo: 'select', opcoes: ESTADO_NUTRICIONAL }
const pragasDoencasAplicacao: Campo[] = [
  { id: 'pragas', rotulo: 'Presença de pragas?', tipo: 'simnao', obrigatorio: true },
  { id: 'pragas_desc', rotulo: 'Quais pragas?', tipo: 'texto', obrigatorio: true, se: { campo: 'pragas', valores: ['Sim'] } },
  { id: 'doencas', rotulo: 'Presença de doenças?', tipo: 'simnao', obrigatorio: true },
  { id: 'doencas_desc', rotulo: 'Quais doenças?', tipo: 'texto', obrigatorio: true, se: { campo: 'doencas', valores: ['Sim'] } },
  { id: 'aplicacao_pos', rotulo: 'Já houve aplicação pós-plantio?', tipo: 'simnao', obrigatorio: true },
  { id: 'aplicacao_tipo', rotulo: 'Tipo de aplicação', tipo: 'select', opcoes: TIPOS_APLICACAO, se: { campo: 'aplicacao_pos', valores: ['Sim'] } },
]

export const MODELOS: Modelo[] = [
  {
    id: 'pre_plantio',
    nome: 'Acompanhamento pré-plantio',
    resumo: 'Solo, análise e correção antes de plantar',
    icone: 'regua',
    campos: [
      cultura,
      area,
      { id: 'analise_solo', rotulo: 'Foi feita análise de solo recente?', tipo: 'simnao', obrigatorio: true },
      { id: 'condicao_solo', rotulo: 'Condição geral do solo', tipo: 'opcoes', opcoes: ['Boa', 'Regular', 'Ruim'], obrigatorio: true },
      { id: 'necessita_correcao', rotulo: 'Necessidade de correção?', tipo: 'simnao', obrigatorio: true },
      { id: 'tipo_correcao', rotulo: 'Tipo de correção', tipo: 'multi', opcoes: ['Calagem', 'Gessagem', 'Adubação'], dica: 'Selecione um ou mais', obrigatorio: true, se: { campo: 'necessita_correcao', valores: ['Sim'] } },
      { id: 'limitacoes', rotulo: 'Existem limitações identificadas?', tipo: 'simnao', obrigatorio: true },
      { id: 'limitacoes_desc', rotulo: 'Quais limitações?', tipo: 'texto', se: { campo: 'limitacoes', valores: ['Sim'] } },
    ],
  },
  {
    id: 'plantio',
    nome: 'Regulagem e acompanhamento de plantio',
    resumo: 'Regulagem de adubo, calcário e sementes por talhão',
    icone: 'broto',
    campos: [
      {
        id: 'regulagens',
        rotulo: 'Quais regulagens você vai registrar?',
        tipo: 'blocos',
        obrigatorio: true,
        blocos: [
          {
            id: 'adubo',
            nome: 'Regulagem de adubo',
            campos: [
              talhao,
              { id: 'adubos', rotulo: 'Adubo utilizado', tipo: 'cadastro', fonte: 'adubo' },
              { id: 'dose', rotulo: 'Dose utilizada', tipo: 'texto', exemplo: 'Ex.: 350 kg/ha', par: true },
              { id: 'velocidade', rotulo: 'Velocidade de trabalho', tipo: 'texto', exemplo: 'Ex.: 6 km/h' },
              complemento,
            ],
          },
          {
            id: 'calcario',
            nome: 'Regulagem de calcário',
            campos: [talhao, { id: 'dose', rotulo: 'Dose utilizada', tipo: 'texto', exemplo: 'Ex.: 2 t/ha', par: true }, { id: 'velocidade', rotulo: 'Velocidade de trabalho', tipo: 'texto', exemplo: 'Ex.: 8 km/h' }, complemento],
          },
          {
            id: 'sementes',
            nome: 'Regulagem de sementes',
            campos: [
              { id: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: ['Semente', 'Muda'], obrigatorio: true },
              talhao,
              { id: 'variedades', rotulo: 'Variedade', tipo: 'cadastro', fonte: 'variedade' },
              { id: 'populacao', rotulo: 'População', tipo: 'texto', exemplo: 'Ex.: 300 mil plantas/ha' },
              { id: 'espacamento', rotulo: 'Espaçamento', tipo: 'texto', exemplo: 'Ex.: 0,50 m', par: true },
              { id: 'plantas_m', rotulo: 'Plantas/m', tipo: 'numero', exemplo: 'Ex.: 14' },
              complemento,
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'stand',
    nome: 'Avaliação de stand e emergência',
    resumo: 'Emergência, vigor, pragas e doenças iniciais',
    icone: 'broto',
    campos: [
      cultura,
      area,
      dataPlantio,
      dap,
      estagio,
      { id: 'desenvolvendo_bem', rotulo: 'Lavoura está se desenvolvendo bem?', tipo: 'simnao', obrigatorio: true },
      vigor,
      nutricional,
      ...pragasDoencasAplicacao,
    ],
  },
  {
    id: 'fenologico',
    nome: 'Acompanhamento pós-plantio / fenológico',
    resumo: 'Desenvolvimento, uniformidade e sanidade',
    icone: 'folha',
    campos: [
      cultura,
      area,
      dataPlantio,
      dap,
      estagio,
      vigor,
      { id: 'desenvolvimento', rotulo: 'Desenvolvimento em relação ao esperado', tipo: 'select', opcoes: ['Acima do esperado', 'Dentro do esperado', 'Abaixo do esperado'], obrigatorio: true },
      { id: 'uniformidade', rotulo: 'Uniformidade', tipo: 'opcoes', opcoes: ['Boa', 'Regular', 'Ruim'], obrigatorio: true },
      nutricional,
      ...pragasDoencasAplicacao,
    ],
  },
  {
    id: 'pragas_doencas',
    nome: 'Diagnóstico de pragas / doenças',
    resumo: 'Diagnóstico e recomendação de produtos',
    icone: 'alerta',
    campos: [
      cultura,
      { id: 'populacao', rotulo: 'População', tipo: 'numero', unidade: 'plantas/ha' },
      { id: 'aplicacao_realizada', rotulo: 'Teve alguma aplicação realizada?', tipo: 'simnao', obrigatorio: true },
      { id: 'diagnosticos', rotulo: 'Diagnóstico', tipo: 'diagnosticos', obrigatorio: true },
      dataPlantio,
      { id: 'produtos', rotulo: 'Recomendação', tipo: 'produtos', comRecomendacao: true },
    ],
  },
  {
    id: 'nutricional',
    nome: 'Avaliação nutricional',
    resumo: 'Sintomas, deficiências e correção',
    icone: 'gota',
    campos: [
      cultura,
      area,
      dataPlantio,
      dap,
      estagio,
      { ...nutricional, obrigatorio: true },
      { id: 'sintomas_visuais', rotulo: 'Sintomas visuais?', tipo: 'simnao', se: { campo: 'estado_nutricional', valores: ['Deficiência leve', 'Deficiência severa', 'Excesso'] } },
      { id: 'tipo_sintoma', rotulo: 'Tipo de sintoma', tipo: 'select', opcoes: ['Clorose', 'Necrose', 'Manchas', 'Arroxeamento', 'Deformação', 'Outro'] },
      { id: 'necessita_correcao', rotulo: 'Necessita de correção?', tipo: 'simnao', obrigatorio: true },
      { id: 'tipo_correcao', rotulo: 'Tipo de correção', tipo: 'select', opcoes: ['Calagem', 'Gessagem', 'Adubação de base', 'Adubação de cobertura', 'Adubação foliar'], se: { campo: 'necessita_correcao', valores: ['Sim'] } },
      vigor,
      { id: 'recomendacao_realizada', rotulo: 'Recomendação realizada?', tipo: 'simnao', obrigatorio: true },
      { id: 'produtos_fechados', rotulo: 'Produtos fechados com a revenda?', tipo: 'simnao' },
    ],
  },
  {
    id: 'regulagem_aplicacao',
    nome: 'Regulagem de aplicação',
    resumo: 'Pressão, vazão, velocidade e produtos',
    icone: 'gota',
    campos: [
      cultura,
      { id: 'pressao', rotulo: 'Pressão (PSI)', tipo: 'numero', par: true },
      { id: 'vazao', rotulo: 'Vazão (L/h)', tipo: 'numero' },
      { id: 'velocidade', rotulo: 'Velocidade de trabalho', tipo: 'numero', unidade: 'km/h' },
      { id: 'equipamento', rotulo: 'Equipamento', tipo: 'texto' },
      { id: 'produtos', rotulo: 'Produto aplicado', tipo: 'produtos' },
    ],
  },
  {
    id: 'pos_aplicacao',
    nome: 'Suporte pós-aplicação',
    resumo: 'Fitotoxidez e possíveis causas',
    icone: 'check',
    campos: [
      cultura,
      { id: 'dias_apos_aplicacao', rotulo: 'Dias após aplicação', tipo: 'numero', obrigatorio: true },
      { id: 'fitotoxidez', rotulo: 'Há sintomas de fitotoxidez?', tipo: 'simnao', obrigatorio: true },
      { id: 'possivel_causa', rotulo: 'Possível causa', tipo: 'texto', se: { campo: 'fitotoxidez', valores: ['Sim'] } },
    ],
  },
  {
    id: 'area_demonstrativa',
    nome: 'Acompanhamento de área demonstrativa',
    resumo: 'Comparação com a testemunha',
    icone: 'relatorio',
    campos: [
      cultura,
      { id: 'area', rotulo: 'Área demonstrativa', tipo: 'numero', unidade: 'ha', dica: 'Descreva em ha' },
      { id: 'tipo_area', rotulo: 'Tipo de área', tipo: 'select', opcoes: ['Lavoura comercial', 'Área experimental', 'Vitrine / dia de campo'] },
      { id: 'localizacao', rotulo: 'Localização na lavoura', tipo: 'texto' },
      { id: 'objetivo', rotulo: 'Objetivo principal', tipo: 'select', opcoes: ['Demonstração comercial', 'Validação técnica', 'Comparativo de produtos', 'Dia de campo'] },
      { id: 'produtos_avaliados', rotulo: 'Produtos avaliados', tipo: 'texto', dica: 'Separe por vírgula' },
      dap,
      estagio,
      { id: 'desenvolvimento_area', rotulo: 'Desenvolvimento da área demonstrativa', tipo: 'opcoes', opcoes: ['Superior', 'Igual', 'Inferior'], obrigatorio: true },
      { id: 'vigor', rotulo: 'Vigor da cultura', tipo: 'opcoes', opcoes: ['Baixo', 'Médio', 'Alto'] },
      { id: 'comparacao', rotulo: 'Comparação com a testemunha', tipo: 'opcoes', opcoes: ['Melhor', 'Igual', 'Pior'], obrigatorio: true },
      { id: 'diferenca', rotulo: 'Diferença percebida', tipo: 'texto' },
    ],
  },
  {
    id: 'colheita',
    nome: 'Regulagem / acompanhamento de colheita',
    resumo: 'Umidade, perdas e qualidade dos grãos',
    icone: 'sol',
    campos: [
      cultura,
      { id: 'area', rotulo: 'Área colhida', tipo: 'numero', unidade: 'ha', dica: 'Descreva em ha' },
      { id: 'data_colheita', rotulo: 'Data da colheita', tipo: 'data' },
      { id: 'colhedora', rotulo: 'Modelo da colhedora', tipo: 'texto' },
      { id: 'estagio_cultura', rotulo: 'Estágio da cultura', tipo: 'select', opcoes: ['Antecipado', 'Ideal', 'Atrasado'] },
      { id: 'umidade_grao', rotulo: 'Umidade do grão', tipo: 'opcoes', opcoes: ['Baixa', 'Ideal', 'Alta'], obrigatorio: true },
      { id: 'condicao_area', rotulo: 'Condição da área', tipo: 'opcoes', opcoes: ['Boa', 'Acamada', 'Desuniforme', 'Com mato'] },
      { id: 'velocidade', rotulo: 'Velocidade da colheita', tipo: 'opcoes', opcoes: ['Baixa', 'Adequada', 'Alta'] },
      { id: 'perdas', rotulo: 'Perdas na colheita', tipo: 'opcoes', opcoes: ['Baixa', 'Média', 'Alta'], obrigatorio: true },
      { id: 'tipo_perda', rotulo: 'Tipo de perda identificada', tipo: 'select', opcoes: ['Grãos no solo', 'Vagens/espigas no solo', 'Plataforma', 'Trilha', 'Limpeza'], se: { campo: 'perdas', valores: ['Média', 'Alta'] } },
      { id: 'qualidade_graos', rotulo: 'Qualidade dos grãos', tipo: 'opcoes', opcoes: ['Boa', 'Regular', 'Ruim'] },
      { id: 'danos_graos', rotulo: 'Presença de danos nos grãos', tipo: 'simnao' },
    ],
  },
  {
    id: 'analise_solo',
    nome: 'Análise de solo',
    resumo: 'Amostras por talhão: textura, CTC e método do P',
    icone: 'regua',
    campos: [
      {
        id: 'amostras',
        rotulo: 'Amostras',
        tipo: 'blocos',
        fixo: true,
        obrigatorio: true,
        blocos: [
          {
            id: 'amostra',
            nome: 'Amostra',
            campos: [
              talhao,
              { id: 'identificacao', rotulo: 'Identificação da amostra', tipo: 'texto', exemplo: 'Ex.: A1' },
              { id: 'textura', rotulo: 'Textura do solo', tipo: 'opcoes', opcoes: ['Arenoso', 'Textura média', 'Argiloso', 'Muito argiloso'] },
              { id: 'ctc', rotulo: 'CTC', tipo: 'numero', unidade: 'cmolc/dm³', par: true },
              { id: 'metodo_p', rotulo: 'Método do fósforo', tipo: 'select', opcoes: ['P Mehlich', 'P Rem', 'P Resina'] },
              complemento,
            ],
          },
        ],
      },
    ],
  },
]

export const modelo = (id: string | null | undefined) => MODELOS.find((m) => m.id === id)

export const visivel = (c: Campo, r: Record<string, Valor>) => !c.se || c.se.valores.includes(String(r[c.se.campo] ?? ''))

const vazio = (v: Valor | undefined): boolean => {
  if (v == null) return true
  if (typeof v === 'string') return v.trim() === ''
  if (Array.isArray(v)) {
    if (v.length && typeof v[0] === 'object' && 'grupo' in (v[0] as object)) return !(v as Diagnostico[]).some((d) => d.itens.length)
    return v.length === 0
  }
  return !v.tipos?.length
}

/** Uma entrada de bloco (ex.: um talhão da regulagem) em texto. */
function textoEntrada(campos: Campo[], e: Record<string, Valor>) {
  return campos
    .filter((c) => visivel(c, e) && !vazio(e[c.id]))
    .map((c) => (c.id === 'talhao' ? String(e[c.id]) : `${c.rotulo}: ${textoValor(c, e[c.id])}`))
    .join(' · ')
}

/** Campos obrigatórios que ainda faltam (só os visíveis). */
export function faltando(m: Modelo, r: Respostas) {
  return m.campos.filter((c) => c.obrigatorio && visivel(c, r) && vazio(r[c.id])).map((c) => c.rotulo)
}

/** Texto legível de uma resposta. */
export function textoValor(c: Campo, v: Valor | undefined): string {
  if (vazio(v)) return ''
  if (c.tipo === 'produtos') {
    return (v as Produto[])
      .filter((p) => p.produto || p.recomendacao)
      .map((p) => [p.recomendacao, p.produto, p.quantidade && `qtd. ${p.quantidade}`].filter(Boolean).join(' · '))
      .join('\n')
  }
  if (c.tipo === 'diagnosticos')
    return (v as Diagnostico[])
      .filter((d) => d.itens.length)
      .map((d) => `${d.grupo}: ${d.itens.join(', ')}`)
      .join('\n')
  if (c.tipo === 'blocos') {
    const b = v as Blocos
    return (c.blocos ?? [])
      .filter((x) => b.tipos.includes(x.id))
      .flatMap((x) => (b.itens[x.id] ?? []).map((e) => `${c.fixo ? '' : x.nome + ' · '}${textoEntrada(x.campos, e)}`))
      .join('\n')
  }
  if (Array.isArray(v)) return (v as string[]).join(', ')
  if (c.tipo === 'data') return new Date(v + 'T12:00:00').toLocaleDateString('pt-BR')
  return c.unidade ? `${v} ${c.unidade}` : String(v)
}

/** Linhas [rótulo, valor] para o resumo, o detalhe e o WhatsApp. */
export function linhasRelatorio(m: Modelo, r: Respostas): [string, string][] {
  return m.campos.filter((c) => visivel(c, r)).map((c) => [c.rotulo.replace(/\?$/, ''), textoValor(c, r[c.id])] as [string, string]).filter(([, t]) => t)
}

/** Dias entre a data do plantio e hoje. */
export function diasApos(dataIso: string) {
  const d = Math.floor((Date.now() - new Date(dataIso + 'T12:00:00').getTime()) / 864e5)
  return d >= 0 ? String(d) : ''
}
