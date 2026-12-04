export type Posicao = { lat: number; lng: number; precisao: number }

export function pegarGps(): Promise<Posicao> {
  return new Promise((ok, falha) => {
    if (!('geolocation' in navigator)) return falha(new Error('Este aparelho não tem GPS disponível.'))
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy) }),
      (e) =>
        falha(
          new Error(
            e.code === 1
              ? 'Permissão de localização negada. Libere o GPS para este site nas configurações do navegador.'
              : 'Não foi possível obter a localização. Tente em local aberto.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 10000 },
    )
  })
}

/** Reduz a foto para no máximo 1600 px e JPEG ~70%, para caber bem no aparelho e subir rápido. */
export async function comprimirImagem(arquivo: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo)
  const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * escala)
  c.height = Math.round(bmp.height * escala)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', 0.7))
}

export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371
  const rad = (x: number) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const fmtData = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''

export const fmtDia = (d: string | null) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '')

export const num = (v: string): number | null => {
  if (v.trim() === '') return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export const txt = (v: string): string | null => (v.trim() === '' ? null : v.trim())

export const TIPOS_VISITA = {
  tecnica: 'Técnica',
  relacionamento: 'Relacionamento',
  negocio: 'Negócio',
} as const

export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

/** Data de hoje (ou da data dada) no fuso do aparelho, no formato AAAA-MM-DD. */
export function hojeLocal(d = new Date()) {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}

export const CULTURAS = ['Soja', 'Milho', 'Milho safrinha', 'Algodão', 'Feijão', 'Trigo', 'Sorgo', 'Café', 'Cana-de-açúcar', 'Pastagem', 'Citros', 'Eucalipto']

/** Safra agrícola corrente: a partir de julho vira a próxima (ex.: 2026/27). */
export function safraAtual(d = new Date()) {
  const a = d.getFullYear()
  return d.getMonth() >= 6 ? `${a}/${String(a + 1).slice(2)}` : `${a - 1}/${String(a).slice(2)}`
}
