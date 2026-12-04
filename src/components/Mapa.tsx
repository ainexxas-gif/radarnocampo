import { useState, type ReactNode } from 'react'
import { Icone } from './Icone'
import { useModoOffline } from '../offline'
import { useFecharNoVoltar } from '../avisos'

type Ponto = { lat: number; lng: number; titulo?: string; sub?: string }

/** Mapa dentro do app (pop-up), com o ponto marcado e um botão para abrir no Google Maps. */
export function MapaPopup({ p, onFechar }: { p: Ponto; onFechar: () => void }) {
  const offline = useModoOffline()
  const semRede = offline || !navigator.onLine
  const [sat, setSat] = useState(true)
  useFecharNoVoltar(true, onFechar)
  const coord = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`
  const embed = `https://maps.google.com/maps?q=${p.lat},${p.lng}&t=${sat ? 'k' : 'm'}&z=16&hl=pt-BR&output=embed`
  return (
    <div className="mapa-fundo" role="dialog" aria-label="Mapa" onClick={onFechar}>
      <div className="mapa-folha" onClick={(e) => e.stopPropagation()}>
        <div className="mapa-topo">
          <div>
            <b>{p.titulo ?? 'Localização'}</b>
            <small>{p.sub ? p.sub + ' · ' : ''}{coord}</small>
          </div>
          <button type="button" className="mapa-x" onClick={onFechar} aria-label="Fechar mapa">
            <Icone nome="fechar" tam={20} />
          </button>
        </div>
        <div className="mapa-quadro">
          {semRede ? (
            <div className="mapa-sem">
              <Icone nome="semsinal" tam={28} />
              <b>Sem internet agora</b>
              <small>O ponto está guardado: {coord}. O mapa aparece quando o aparelho voltar a ficar online.</small>
            </div>
          ) : (
            <iframe title="Mapa" src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          )}
          {!semRede && (
            <div className="mapa-camadas">
              <button type="button" className={sat ? 'on' : ''} onClick={() => setSat(true)}>
                Satélite
              </button>
              <button type="button" className={!sat ? 'on' : ''} onClick={() => setSat(false)}>
                Mapa
              </button>
            </div>
          )}
        </div>
        <a className="botao largo sinal" href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
          <Icone nome="pin" tam={18} /> Abrir no Google Maps
        </a>
      </div>
    </div>
  )
}

/** Link "ver no mapa" que abre o pop-up. */
export function LinkMapa({ p, children, className }: { p: Ponto; children: ReactNode; className?: string }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" className={className ?? 'link-mapa'} onClick={(e) => { e.stopPropagation(); setAberto(true) }}>
        {children}
      </button>
      {aberto && <MapaPopup p={p} onFechar={() => setAberto(false)} />}
    </>
  )
}
