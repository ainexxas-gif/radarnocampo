/** Ícones em SVG próprio (sem biblioteca nem rede). Traço 2, cantos arredondados. */
const P: Record<string, string> = {
  baixar: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  email: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1M3.5 7l8.5 6.5L20.5 7',
  cadeado: 'M7 11h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1M8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  olho: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  olhofechado: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  inicio: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  clientes: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15 4.1a3.25 3.25 0 0 1 0 6.3',
  visitas: 'M9 4h6M9 4a1 1 0 0 0-1 1v1h8V5a1 1 0 0 0-1-1M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12l2 2 4-4M9 17h6',
  conta: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
  mais: 'M12 5v14M5 12h14',
  voltar: 'M15 5l-7 7 7 7',
  seta: 'M9 5l7 7-7 7',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  relogio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
  calendario: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M4 10h16M8 3v4M16 3v4',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7',
  mira: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3',
  editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  lixo: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  whats: 'M4 20l1.3-3.9A8 8 0 1 1 8 19zM9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-2-1-1 .8a4 4 0 0 1-2.2-2.2l.8-1-1-2z',
  telefone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1',
  fazenda: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6',
  talhao: 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13',
  busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4',
  sync: 'M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18 3v4h-4M6 21v-4h4',
  nuvem: 'M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
  semsinal: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.3-2.5M19 13a10 10 0 0 0-3-2M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 11 5.1M12 20h.01',
  sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  lua: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8',
  folha: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7',
  check: 'M5 12l5 5 9-10',
  sair: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3',
  fechar: 'M6 6l12 12M18 6L6 18',
  baixo: 'M6 9l6 6 6-6',
  nuvem2: 'M7 18h10a4 4 0 0 0 .7-7.94A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z',
  solnuvem: 'M12 3v1.5M5.6 5.6l1 1M3 12h1.5M18.4 5.6l-1 1M8.5 11.2A3.7 3.7 0 0 1 15.4 9M9 20h8.5a3.5 3.5 0 0 0 .6-6.95 5 5 0 0 0-9.4-.9A3.95 3.95 0 0 0 9 20z',
  chuva: 'M7 15h10a4 4 0 0 0 .7-7.94A6 6 0 0 0 6.2 6.1 4.5 4.5 0 0 0 7 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3',
  raio: 'M7 15h10a4 4 0 0 0 .7-7.94A6 6 0 0 0 6.2 6.1 4.5 4.5 0 0 0 7 15zM12 15l-2 4h4l-2 4',
  termometro: 'M12 3a2 2 0 0 0-2 2v9.3a4 4 0 1 0 4 0V5a2 2 0 0 0-2-2zM12 17.5v-6',
  gota: 'M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z',
  vento: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7',
  calmais: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5',
  relatorio: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M14 3v5h5M9 13h6M9 17h6',
  pastasync: 'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9.5 13.5a2.5 2.5 0 0 1 4.6-1.3M14.5 13.5a2.5 2.5 0 0 1-4.6 1.3M14.3 10.8v1.5h-1.5M9.7 16.2v-1.5h1.5',
  alerta: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  broto: 'M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.5-5-6-5 0 3 2.5 5 6 5z',
  regua: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
}

export type NomeIcone = keyof typeof P

export function Icone({ nome, tam = 20, className }: { nome: NomeIcone; tam?: number; className?: string }) {
  return (
    <svg className={'ico ' + (className ?? '')} width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[nome]} />
    </svg>
  )
}

/** Marca do produto: radar com ponteiro e alvo verde. Sem fundo, para usar sobre o azul. */
export function Radar({ tam = 36 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 64 64" aria-hidden="true" className="radar">
      <g transform="translate(32 32) scale(1.2) translate(-32 -32)">
          <circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" strokeWidth="5" />
          <circle cx="32" cy="32" r="10.5" fill="none" stroke="currentColor" strokeWidth="4" opacity=".5" />
          <circle cx="32" cy="32" r="4" fill="currentColor" />
          <path d="M32 32 L32.00 9.80 A22.2 22.2 0 0 1 51.23 20.90 Z" fill="#16A38A" opacity="0.2" />
          <g transform="translate(34.05 14.06) scale(0.525)"><path d="M10 20 C10 16 10.3 13.5 9.6 11" fill="none" stroke="#16A38A" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10.1 14.5 C10.6 13.2 11.2 12.4 12 11.8" fill="none" stroke="#16A38A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M9.6 11.6 C14.1 2.6 6.5 -0.5 0.2 1.8 C-1.2 6.9 2.2 14.0 9.6 11.6 Z" fill="#16A38A" />
          <path d="M9.0 11.0 Q4.2 7.4 2.3 4.0" fill="none" stroke="#0F2D52" strokeWidth="0.9" strokeLinecap="round" />
          <path d="M11.6 12.3 C18.5 16.5 21.3 10.8 19.8 5.6 C15.9 4.1 10.1 6.3 11.6 12.3 Z" fill="#16A38A" />
          <path d="M12.1 11.9 Q16.2 9.6 18.0 7.1" fill="none" stroke="#0F2D52" strokeWidth="0.85" strokeLinecap="round" />
          </g>
      </g>
    </svg>
  )
}
