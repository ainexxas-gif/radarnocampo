/** Texturas desenhadas em SVG para o fundo dos cartões de talhão, pela cultura. */
const svg = (w: number, h: number, corpo: string, fundo: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><rect width='100%' height='100%' fill='${fundo}'/>${corpo}</svg>`)}")`

function graos(cor: string, sombra: string, fundo: string, rx: number, ry: number, seed: number) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  let corpo = ''
  for (let i = 0; i < 26; i++) {
    const x = r() * 120
    const y = r() * 120
    const a = r() * 180
    corpo += `<g transform='translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})'><ellipse rx='${rx}' ry='${ry}' fill='${sombra}' transform='translate(1.2 1.6)'/><ellipse rx='${rx}' ry='${ry}' fill='${cor}'/><ellipse rx='${rx * 0.35}' ry='${ry * 0.3}' cx='-${rx * 0.3}' cy='-${ry * 0.35}' fill='white' opacity='.45'/></g>`
  }
  return svg(120, 120, corpo, fundo)
}

export function texturaCultura(cultura: string | null): string {
  const c = (cultura ?? '').toLowerCase()
  if (c.includes('soja')) return graos('#F1DDAE', '#C9A96A', '#E3C98F', 7, 6, 7)
  if (c.includes('milho') || c.includes('sorgo')) return graos('#F6B72E', '#C9861A', '#E89F1E', 6, 7.5, 11)
  if (c.includes('feij')) return graos('#8A3B2E', '#5A2219', '#A6584A', 7.5, 4.5, 5)
  if (c.includes('café') || c.includes('cafe')) return graos('#B3261E', '#6E1611', '#3F6B2A', 6, 6, 3)
  if (c.includes('algod')) return graos('#FFFFFF', '#C9D3CC', '#5E7F4E', 8, 7, 9)
  if (c.includes('trigo')) return graos('#E8C67A', '#B48E44', '#D9B262', 4, 8, 13)
  if (c.includes('cana') || c.includes('pasto') || c.includes('pastagem') || c.includes('euca'))
    return svg(40, 40, `<path d='M0 40 L12 0 M10 40 L22 0 M20 40 L32 0 M30 40 L42 0' stroke='#3E7B32' stroke-width='5'/>`, '#5E9A3F')
  return svg(40, 40, `<path d='M0 10 H40 M0 30 H40' stroke='#7A5636' stroke-width='6' opacity='.5'/>`, '#9C7450')
}
