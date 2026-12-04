import { podeUsarRede } from './offline'
import { useEffect, useState } from 'react'
import { pegarGps } from './util'
import type { NomeIcone } from './components/Icone'

export type Clima = {
  cidade: string
  temp: number
  max: number
  min: number
  umidade: number
  vento: number
  codigo: number
  em: number
}

const CHAVE = 'radarnocampo.clima'

/** Código de tempo da Open-Meteo (WMO) para texto e ícone. */
export function descreverTempo(c: number): { texto: string; icone: NomeIcone } {
  if (c === 0) return { texto: 'Céu limpo', icone: 'sol' }
  if (c <= 2) return { texto: 'Parcialmente nublado', icone: 'solnuvem' }
  if (c === 3) return { texto: 'Nublado', icone: 'nuvem2' }
  if (c <= 48) return { texto: 'Neblina', icone: 'nuvem2' }
  if (c <= 67 || (c >= 80 && c <= 82)) return { texto: c >= 80 ? 'Pancadas de chuva' : 'Chuva', icone: 'chuva' }
  if (c <= 77) return { texto: 'Granizo', icone: 'chuva' }
  return { texto: 'Trovoadas', icone: 'raio' }
}

function lerCache(): Clima | null {
  try {
    const v = localStorage.getItem(CHAVE)
    return v ? (JSON.parse(v) as Clima) : null
  } catch {
    return null
  }
}

async function buscar(): Promise<Clima> {
  const p = await pegarGps()
  const lat = p.lat.toFixed(3)
  const lng = p.lng.toFixed(3)
  const [t, g] = await Promise.all([
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`,
    ).then((r) => r.json()),
    fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=pt`)
      .then((r) => r.json())
      .catch(() => null),
  ])
  const uf = (g?.principalSubdivisionCode as string | undefined)?.replace('BR-', '')
  const cidade = g?.city || g?.locality || 'Sua região'
  const c: Clima = {
    cidade: uf ? `${cidade} - ${uf}` : cidade,
    temp: Math.round(t.current.temperature_2m),
    max: Math.round(t.daily.temperature_2m_max[0]),
    min: Math.round(t.daily.temperature_2m_min[0]),
    umidade: Math.round(t.current.relative_humidity_2m),
    vento: Math.round(t.current.wind_speed_10m * 10) / 10,
    codigo: t.current.weather_code,
    em: Date.now(),
  }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(c))
  } catch {
    /* sem cache */
  }
  return c
}

/** Clima da posição atual. Mostra o último valor guardado na hora e atualiza a cada 30 min quando há sinal. */
export function useClima() {
  const [clima, setClima] = useState<Clima | null>(lerCache)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    const c = lerCache()
    if (c && Date.now() - c.em < 30 * 60_000) return
    if (!podeUsarRede()) return
    buscar()
      .then(setClima)
      .catch(() => setErro(true))
  }, [])
  return { clima, erro }
}
