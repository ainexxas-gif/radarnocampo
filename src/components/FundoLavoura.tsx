import { useEffect, useRef, useState } from 'react'
import { podeUsarRede } from '../offline'

/**
 * Fundo da tela de entrada: vídeo de lavoura quando existe o arquivo public/login-fundo.mp4
 * (e há internet). Enquanto o vídeo não toca, ou sem ele, desenha uma lavoura animada
 * (linhas de plantio passando ao entardecer), leve e sem baixar nada.
 */
export const TEM_VIDEO = false
const VIDEO = import.meta.env.BASE_URL + 'login-fundo.mp4'
const POSTER = import.meta.env.BASE_URL + 'login-fundo.jpg'

export function FundoLavoura() {
  const tela = useRef<HTMLCanvasElement>(null)
  const [videoTocando, setVideoTocando] = useState(false)
  const economia = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  const usarVideo = TEM_VIDEO && podeUsarRede() && !economia

  useEffect(() => {
    if (videoTocando) return
    const c = tela.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0
    let H = 0
    let arvores: number[] = []
    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      W = c.clientWidth
      H = c.clientHeight
      c.width = Math.round(W * dpr)
      c.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // linha de árvores no horizonte (fixa, gerada uma vez por tamanho)
      arvores = []
      let a = 0
      for (let x = 0; x <= W + 8; x += 6) {
        a += (Math.sin(x * 0.031) + Math.sin(x * 0.0071 + 2) * 1.6 + (sorte(x) - 0.5) * 1.2) * 0.9
        a *= 0.86
        arvores.push(Math.max(0, 7 + a * 2.4 + Math.sin(x * 0.013) * 5))
      }
    }
    ajustar()
    const obs = new ResizeObserver(ajustar)
    obs.observe(c)

    let raf = 0
    let ultimo = 0
    const inicio = performance.now()
    const desenhar = (agora: number) => {
      raf = requestAnimationFrame(desenhar)
      if (document.hidden || agora - ultimo < 33) return
      ultimo = agora
      cena(ctx, W, H, arvores, parado ? 4 : (agora - inicio) / 1000)
      if (parado) cancelAnimationFrame(raf)
    }
    raf = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(raf)
      obs.disconnect()
    }
  }, [videoTocando])

  return (
    <div className="lavoura" aria-hidden="true">
      <canvas ref={tela} />
      {usarVideo && (
        <video
          className={videoTocando ? 'on' : ''}
          src={VIDEO}
          poster={POSTER}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onPlaying={() => setVideoTocando(true)}
        />
      )}
    </div>
  )
}

function sorte(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const VERDES = ['#2E6B2C', '#3A7D33', '#27602A', '#4A8F3A', '#336F2F']

/** Uma cena: céu dourado, sol baixo, árvores no horizonte e linhas de soja vindo na direção de quem olha. */
function cena(ctx: CanvasRenderingContext2D, W: number, H: number, arvores: number[], t: number) {
  const hor = Math.round(H * (W > H ? 0.46 : 0.4))
  const f = Math.max(W, H * 0.62) * 0.9
  const alt = 2.4 // altura da câmera (m)
  const espRow = 0.5 // espaçamento entre linhas (m)
  const andou = t * 1.3 // metros percorridos
  const desvio = Math.sin(t * 0.21) * 0.35 // leve balanço lateral
  const cx = W / 2 + Math.sin(t * 0.13) * W * 0.02

  // céu
  const ceu = ctx.createLinearGradient(0, 0, 0, hor)
  ceu.addColorStop(0, '#0A1A33')
  ceu.addColorStop(0.45, '#1D4A78')
  ceu.addColorStop(0.8, '#C98B5A')
  ceu.addColorStop(1, '#F6C27A')
  ctx.fillStyle = ceu
  ctx.fillRect(0, 0, W, hor + 1)

  // sol
  const sx = W * 0.7
  const sol = ctx.createRadialGradient(sx, hor - 6, 2, sx, hor - 6, Math.max(W, H) * 0.55)
  sol.addColorStop(0, 'rgba(255,236,190,1)')
  sol.addColorStop(0.04, 'rgba(255,214,150,.9)')
  sol.addColorStop(0.25, 'rgba(255,170,90,.28)')
  sol.addColorStop(1, 'rgba(255,170,90,0)')
  ctx.fillStyle = sol
  ctx.fillRect(0, 0, W, H)

  // árvores
  ctx.fillStyle = '#1C3326'
  ctx.beginPath()
  ctx.moveTo(0, hor + 1)
  arvores.forEach((a, i) => ctx.lineTo(i * 6, hor - a))
  ctx.lineTo(W, hor + 1)
  ctx.closePath()
  ctx.fill()

  // chão (solo entre as linhas)
  const chao = ctx.createLinearGradient(0, hor, 0, H)
  chao.addColorStop(0, '#6E6B45')
  chao.addColorStop(0.12, '#3B3A24')
  chao.addColorStop(1, '#1E1C12')
  ctx.fillStyle = chao
  ctx.fillRect(0, hor, W, H - hor)

  const px = (x: number, z: number) => cx + ((x - desvio) / z) * f
  const py = (z: number) => hor + (alt / z) * f

  // faixas das linhas (dossel) até o horizonte
  const zPerto = Math.max(0.6, (alt * f) / (H - hor + 40))
  const zLonge = 160
  const meiaLarg = 0.19
  const nRows = Math.ceil(((W / 2 / f) * zLonge) / espRow) + 2
  const faixa = ctx.createLinearGradient(0, hor, 0, H)
  faixa.addColorStop(0, '#7C8A4E')
  faixa.addColorStop(0.08, '#3F7034')
  faixa.addColorStop(1, '#1F4E22')
  ctx.fillStyle = faixa
  for (let k = -nRows; k <= nRows; k++) {
    const x = k * espRow
    ctx.beginPath()
    ctx.moveTo(px(x - meiaLarg, zPerto), py(zPerto))
    ctx.lineTo(px(x - meiaLarg * 0.6, zLonge), py(zLonge))
    ctx.lineTo(px(x + meiaLarg * 0.6, zLonge), py(zLonge))
    ctx.lineTo(px(x + meiaLarg, zPerto), py(zPerto))
    ctx.closePath()
    ctx.fill()
  }

  // plantas de perto (de longe para perto)
  const espPl = 0.32
  const zMax = 11
  const desl = andou % espPl
  const rowsPerto = Math.ceil(((W / 2 / f) * zMax) / espRow) + 1
  for (let z = zMax; z > zPerto * 0.8; z -= espPl) {
    const zz = z - desl
    if (zz <= 0.3) continue
    const y = py(zz)
    if (y > H + 60) continue
    const idx = Math.round((zz + andou) / espPl)
    const r = (0.2 / zz) * f
    const nevoa = Math.min(1, (zz - 4) / 7)
    for (let k = -rowsPerto; k <= rowsPerto; k++) {
      const x = px(k * espRow, zz)
      if (x < -r * 2 || x > W + r * 2) continue
      const s = sorte(idx * 31 + k * 7)
      for (let l = 0; l < 3; l++) {
        const s2 = sorte(idx * 13 + k * 5 + l * 17)
        ctx.fillStyle = VERDES[Math.floor(s2 * VERDES.length)]
        ctx.beginPath()
        ctx.ellipse(x + (s2 - 0.5) * r * 1.4, y - r * (0.5 + s * 0.4) - l * r * 0.25, r * (0.55 + s2 * 0.3), r * (0.35 + s * 0.2), (s2 - 0.5) * 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
      if (nevoa > 0) {
        ctx.fillStyle = `rgba(150,150,100,${nevoa * 0.35})`
        ctx.beginPath()
        ctx.ellipse(x, y - r * 0.7, r * 0.9, r * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // névoa dourada no horizonte
  const nev = ctx.createLinearGradient(0, hor - 30, 0, hor + H * 0.12)
  nev.addColorStop(0, 'rgba(246,194,122,0)')
  nev.addColorStop(0.35, 'rgba(246,194,122,.45)')
  nev.addColorStop(1, 'rgba(246,194,122,0)')
  ctx.fillStyle = nev
  ctx.fillRect(0, hor - 30, W, H * 0.12 + 30)
}
