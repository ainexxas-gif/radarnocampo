import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { sincronizar } from '../sync'
import { definirModoOffline } from '../offline'
import { TopoBranco, useEstadoSync, Vazio } from '../components/ui'
import { Icone } from '../components/Icone'
import { fmtData } from '../util'

/** O que está guardado no aparelho e ainda não foi enviado ao servidor. */
export default function Sincronizacao() {
  const { texto, st, offline } = useEstadoSync()
  const d = useLiveQuery(async () => {
    const [clientes, props, talhoes, visitas, fotos] = await Promise.all([
      db.clientes.where('_sync').equals(1).toArray(),
      db.propriedades.where('_sync').equals(1).toArray(),
      db.talhoes.where('_sync').equals(1).toArray(),
      db.visitas.where('_sync').equals(1).toArray(),
      db.fotos.where('_sync').equals(1).count(),
    ])
    const nomes = new Map((await db.clientes.toArray()).map((c) => [c.id, c.nome]))
    const nomeProp = new Map((await db.propriedades.toArray()).map((p) => [p.id, p.nome]))
    const itens: { ico: string; t: string; s: string }[] = [
      ...visitas.map((v) => ({ ico: 'calendario', t: `Visita · ${nomes.get(v.cliente_id) ?? 'produtor'}`, s: [v.propriedade_id && nomeProp.get(v.propriedade_id), fmtData(v.data_hora)].filter(Boolean).join(' · ') })),
      ...props.map((p) => ({ ico: 'fazenda', t: `Área · ${p.nome}`, s: nomes.get(p.cliente_id) ?? '' })),
      ...talhoes.map((t) => ({ ico: 'talhao', t: `Talhão · ${t.nome}`, s: nomeProp.get(t.propriedade_id) ?? '' })),
      ...clientes.map((c) => ({ ico: 'conta', t: `Produtor · ${c.nome}`, s: [c.municipio, c.uf].filter(Boolean).join(' - ') })),
    ]
    if (fotos) itens.push({ ico: 'camera', t: `${fotos} ${fotos === 1 ? 'foto' : 'fotos'}`, s: 'Sobem por último, quando houver sinal' })
    return itens
  }, [])

  return (
    <div className="tela">
      <TopoBranco titulo="Sincronização" sub={texto} voltar="/" seta />
      <div className="miolo form pilha">
        {offline ? (
          <div className="faixa-offline">
            <Icone nome="semsinal" tam={20} />
            <span>Modo offline ligado. Nada é enviado até você desligar.</span>
            <button className="botao peq branco" onClick={() => definirModoOffline(false)}>
              Desligar
            </button>
          </div>
        ) : (
          <button className="botao largo" onClick={() => sincronizar()} disabled={st.rodando || !navigator.onLine}>
            <Icone nome="sync" tam={18} /> {st.rodando ? 'Sincronizando…' : navigator.onLine ? 'Sincronizar agora' : 'Sem sinal agora'}
          </button>
        )}
        {st.erro && <p className="aviso erro">Último erro: {st.erro}</p>}
        {d && d.length === 0 ? (
          <Vazio>Tudo enviado. Nada pendente neste aparelho.</Vazio>
        ) : (
          <div className="pilha" style={{ gap: 8 }}>
            <span className="rotulo-solto">Aguardando envio</span>
            {d?.map((x, i) => (
              <div className="linha-acao" key={i}>
                <Icone nome={x.ico} tam={20} />
                <span>
                  {x.t}
                  {x.s && (
                    <>
                      <br />
                      <small style={{ color: 'var(--suave)', fontSize: 12.5 }}>{x.s}</small>
                    </>
                  )}
                </span>
                <span className="chip ambar">Não enviado</span>
              </div>
            ))}
          </div>
        )}
        <p className="dica">Tudo isso já está salvo no aparelho. Não feche a conta antes de enviar.</p>
      </div>
    </div>
  )
}
