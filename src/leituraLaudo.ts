import { supabase } from './supabase'
import { comprimirImagem } from './util'
import type { CamadaSolo } from './db'

/** Resultado da leitura automática do laudo (função "ler-laudo" no Supabase). */
export type CamadaLida = Partial<Record<keyof CamadaSolo, number | null>> & { profundidade: '0-20' | '20-40' }
export type AmostraLida = { identificacao: string | null; camadas: CamadaLida[] }
export type LaudoLido = { laboratorio: string | null; data_coleta: string | null; amostras: AmostraLida[]; avisos: string[] }

const demo = import.meta.env.VITE_DEMO === '1'

const paraBase64 = (b: Blob) =>
  new Promise<string>((ok, falha) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] ?? '')
    r.onerror = () => falha(r.error)
    r.readAsDataURL(b)
  })

export async function lerLaudo(arquivo: File): Promise<LaudoLido | { erro: string }> {
  if (demo) {
    await new Promise((r) => setTimeout(r, 1400))
    return {
      laboratorio: 'Laboratório Exemplo',
      data_coleta: null,
      amostras: [
        {
          identificacao: 'Gleba 1',
          camadas: [
            { profundidade: '0-20', ph_cacl2: 4.8, ca: 1.6, mg: 0.6, k: 78, al: 0.3, h_al: 4.6, p_mehlich: 3, s: 6, mo: 28, argila: 45 },
            { profundidade: '20-40', ph_cacl2: 4.5, ca: 0.4, mg: 0.2, k: 40, al: 0.6, h_al: 4.9, p_mehlich: 1.2, s: 9, mo: 19, argila: 48 },
          ],
        },
        { identificacao: 'Gleba 2', camadas: [{ profundidade: '0-20', ph_cacl2: 5.4, ca: 3.1, mg: 1.1, k: 120, al: 0, h_al: 3.2, p_mehlich: 14, s: 8, mo: 31, argila: 38 }] },
      ],
      avisos: ['Demonstração: estes números são de exemplo. No app publicado vêm da sua foto.', 'Potássio estava em mmolc/dm³ e foi convertido para mg/dm³.'],
    }
  }
  const sb = supabase()
  if (!sb) return { erro: 'Sem servidor configurado.' }
  if (!navigator.onLine) return { erro: 'Ler o laudo pela foto precisa de internet. Você pode digitar os valores agora.' }
  const ehPdf = arquivo.type === 'application/pdf'
  if (ehPdf && arquivo.size > 9_000_000) return { erro: 'PDF grande demais (máximo 9 MB).' }
  // Foto: reduz para ~2000 px (mais rápido e barato, ainda legível)
  const blob = ehPdf ? arquivo : await comprimirImagem(arquivo, 2000)
  const dados = await paraBase64(blob)
  await sb.auth.getSession().catch(() => null)
  const { data, error } = await sb.functions.invoke('ler-laudo', { body: { dados, tipo: ehPdf ? 'application/pdf' : 'image/jpeg' } })
  if (error) {
    const r = (error as { context?: Response }).context
    const status = r && typeof r.status === 'number' ? r.status : 0
    let j: { erro?: string } = {}
    try {
      j = JSON.parse((await r?.text()) ?? '')
    } catch {
      /* sem corpo */
    }
    if (j.erro) return { erro: j.erro }
    if (status === 404) return { erro: 'A leitura de laudo ainda não foi instalada no Supabase (função "ler-laudo").' }
    if (status === 401) return { erro: 'O Supabase barrou a leitura. Em Edge Functions → ler-laudo → Details, desligue "Verify JWT with legacy secret".' }
    return { erro: 'Não foi possível ler agora. Confira a internet e tente de novo.' }
  }
  return data as LaudoLido
}
