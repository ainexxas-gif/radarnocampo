// Radar no Campo · função "ler-laudo" (roda no servidor do Supabase, nunca no app)
// Recebe a foto (ou PDF) de um laudo de análise de solo e devolve os números lidos,
// já convertidos para as unidades do app. Quem usa sempre confere antes de salvar.
// A chave fica só aqui, nos segredos do Supabase:
//   OPENAI_API_KEY    → usa a OpenAI (modelo em OPENAI_MODELO, padrão gpt-6.2-sol)
//   ANTHROPIC_API_KEY → usa o Claude (modelo em LAUDO_MODELO, padrão claude-opus-5-5)
// Se as duas existirem, usa a OpenAI.
import { createClient } from 'npm:@supabase/supabase-js@2'
import Anthropic from 'npm:@anthropic-ai/sdk'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const resp = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const num = { type: ['number', 'null'] }
const txt = { type: ['string', 'null'] }
const CAMPOS = ['ph_cacl2', 'ca', 'mg', 'k', 'al', 'h_al', 'p_mehlich', 's', 'mo', 'argila'] as const
const camada = {
  type: 'object',
  additionalProperties: false,
  required: ['profundidade', ...CAMPOS],
  properties: { profundidade: { type: 'string', enum: ['0-20', '20-40'] }, ...Object.fromEntries(CAMPOS.map((c) => [c, num])) },
}
const amostra = {
  type: 'object',
  additionalProperties: false,
  required: ['identificacao', 'camadas'],
  properties: { identificacao: txt, camadas: { type: 'array', items: camada } },
}
const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['e_laudo', 'laboratorio', 'data_coleta', 'amostras', 'avisos'],
  properties: {
    e_laudo: { type: 'boolean' },
    laboratorio: txt,
    data_coleta: { type: ['string', 'null'], description: 'AAAA-MM-DD' },
    amostras: { type: 'array', items: amostra },
    avisos: { type: 'array', items: { type: 'string' } },
  },
}

const INSTRUCOES = `Você lê laudos brasileiros de análise química e física de solo e devolve os valores no formato pedido.

Devolva cada valor já convertido para estas unidades:
- ph_cacl2: pH em CaCl2 (se o laudo só tiver pH em água, deixe null e avise)
- ca, mg, al, h_al: cmolc/dm³ (mmolc/dm³ ÷ 10; meq/100 cm³ = cmolc/dm³)
- k: mg/dm³ (cmolc/dm³ × 391; mmolc/dm³ × 39,1)
- p_mehlich: mg/dm³ de P Mehlich-1 (se o laudo trouxer P resina ou P remanescente no lugar, deixe null e avise)
- s: mg/dm³ de enxofre
- mo: g/dm³ de matéria orgânica (% ou dag/kg × 10; se vier carbono orgânico, MO = C × 1,724)
- argila: % (g/kg ÷ 10)

Regras:
- Separe as camadas por profundidade: 0-20 cm e 20-40 cm. Camadas como 0-10 ou 0-25 vão para a mais próxima e geram um aviso.
- Se o laudo tiver várias amostras (glebas/talhões), devolva uma entrada para cada, com a identificação escrita no laudo.
- Nunca invente valor: o que não estiver legível ou não existir fica null.
- Em avisos, escreva em português simples cada conversão feita, valor duvidoso ou ilegível.
- Se a imagem não for um laudo de solo, devolva e_laudo = false e amostras vazio.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return resp({ erro: 'Use POST' }, 405)
  try {
    const chaveOpenai = Deno.env.get('OPENAI_API_KEY')
    const chave = Deno.env.get('ANTHROPIC_API_KEY')
    if (!chaveOpenai && !chave) return resp({ erro: 'A leitura de laudo ainda não foi ligada: falta a chave OPENAI_API_KEY nos segredos da função no Supabase.' }, 503)

    // Só quem está logado no app pode usar (evita gasto por terceiros)
    const comoUsuario = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: eu, error: erroEu } = await comoUsuario.auth.getUser()
    if (erroEu || !eu.user) return resp({ erro: 'Entre no app de novo e tente outra vez.' }, 401)

    const corpo = await req.json()
    const dados = String(corpo.dados ?? '')
    const tipo = String(corpo.tipo ?? 'image/jpeg')
    if (!dados || dados.length > 14_000_000) return resp({ erro: 'Arquivo vazio ou grande demais.' }, 400)
    const ehPdf = tipo === 'application/pdf'
    if (!ehPdf && !['image/jpeg', 'image/png', 'image/webp'].includes(tipo)) return resp({ erro: 'Envie uma foto (JPG/PNG) ou um PDF.' }, 400)

    let texto: string | undefined
    if (chaveOpenai) {
      // OpenAI · Responses API com saída em JSON no formato do esquema
      const arquivo = ehPdf
        ? { type: 'input_file', filename: 'laudo.pdf', file_data: `data:application/pdf;base64,${dados}` }
        : { type: 'input_image', image_url: `data:${tipo};base64,${dados}`, detail: 'high' }
      const r = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${chaveOpenai}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: Deno.env.get('OPENAI_MODELO') || 'gpt-6.2-sol',
          instructions: INSTRUCOES,
          input: [{ role: 'user', content: [arquivo, { type: 'input_text', text: 'Leia este laudo de solo.' }] }],
          text: { format: { type: 'json_schema', name: 'laudo_solo', schema: ESQUEMA, strict: true } },
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        const m = String(j?.error?.message ?? r.status)
        if (r.status === 401) throw new Error('authentication: ' + m)
        if (r.status === 429 && /quota|billing|credit/i.test(m)) throw new Error('billing: ' + m)
        if (r.status === 429) throw new Error('rate: ' + m)
        if (r.status === 404 || /model.*(not exist|not found|does not exist|access)/i.test(m)) throw new Error('Modelo não disponível na sua conta OpenAI (' + m + '). Troque o segredo OPENAI_MODELO.')
        throw new Error(m)
      }
      texto =
        j.output_text ??
        (j.output ?? [])
          .flatMap((o: { content?: { type: string; text?: string; refusal?: string }[] }) => o.content ?? [])
          .find((c: { type: string }) => c.type === 'output_text')?.text
      if (!texto) return resp({ erro: 'Não foi possível ler esta imagem. Preencha à mão.' }, 422)
    } else {
      const client = new Anthropic({ apiKey: chave })
      const arquivo = ehPdf
        ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: dados } }
        : { type: 'image', source: { type: 'base64', media_type: tipo, data: dados } }
      const r = await client.beta.messages.create({
        model: Deno.env.get('LAUDO_MODELO') || 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA } },
        system: INSTRUCOES,
        messages: [{ role: 'user', content: [arquivo, { type: 'text', text: 'Leia este laudo de solo.' }] }],
      } as never)
      const msg = r as unknown as { stop_reason: string; content: { type: string; text?: string }[] }
      if (msg.stop_reason === 'refusal') return resp({ erro: 'Não foi possível ler esta imagem. Preencha à mão.' }, 422)
      texto = msg.content.find((b) => b.type === 'text')?.text
    }
    if (!texto) return resp({ erro: 'A leitura voltou vazia. Tente outra foto, mais de perto e com boa luz.' }, 502)
    const lido = JSON.parse(texto)
    if (!lido.e_laudo) return resp({ erro: 'Essa imagem não parece um laudo de análise de solo.' }, 422)
    return resp(lido)
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (/credit|billing|balance|quota/i.test(m)) return resp({ erro: 'A conta da API está sem crédito. Adicione crédito em platform.openai.com (Billing).' }, 402)
    if (/authentication|api key|401/i.test(m)) return resp({ erro: 'A chave da API no Supabase está errada ou foi apagada.' }, 401)
    if (/^Modelo/.test(m)) return resp({ erro: m.slice(0, 240) }, 400)
    if (/rate|429|overloaded|529/i.test(m)) return resp({ erro: 'O serviço de leitura está ocupado. Tente de novo em um minuto.' }, 429)
    return resp({ erro: 'Erro na leitura: ' + m.slice(0, 200) }, 500)
  }
})
