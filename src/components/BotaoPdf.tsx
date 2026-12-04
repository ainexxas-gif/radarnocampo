import { useState } from 'react'
import { useAcesso } from '../acesso'
import { getMeta } from '../db'
import { entregarPdf, podeCompartilharArquivo, type ExtrasPdf, type PdfPronto } from '../pdf'
import { Icone } from './Icone'

/** Botão que monta um PDF no aparelho e depois oferece Enviar (WhatsApp etc.) ou Baixar. */
export function BotaoPdf({ gerar, rotulo, antes }: { gerar: (ex: ExtrasPdf) => Promise<PdfPronto>; rotulo: string; antes?: () => Promise<unknown> }) {
  const acesso = useAcesso()
  const [estado, setEstado] = useState<'parado' | 'gerando' | 'erro'>('parado')
  const [pdf, setPdf] = useState<PdfPronto | null>(null)
  const compartilha = podeCompartilharArquivo()
  async function montar() {
    setEstado('gerando')
    try {
      const consultor = (await getMeta<string>('nome_usuario')) ?? ''
      if (antes) await antes()
      setPdf(await gerar({ consultor, empresa: acesso?.empresa }))
      setEstado('parado')
    } catch {
      setEstado('erro')
    }
  }
  if (pdf)
    return (
      <div className="pdf-pronto">
        <div className="pdf-nome">
          <span className="pdf-ico">PDF</span>
          <div>
            <b>{pdf.nome}</b>
            <small>Pronto para mandar ao cliente</small>
          </div>
        </div>
        <div className="linha">
          {compartilha && (
            <button type="button" className="botao sinal largo" onClick={() => entregarPdf(pdf, 'compartilhar')}>
              <Icone nome="whats" tam={18} /> Enviar
            </button>
          )}
          <button type="button" className={'botao largo ' + (compartilha ? 'claro' : 'sinal')} onClick={() => entregarPdf(pdf, 'baixar')}>
            <Icone nome="baixo" tam={18} /> Baixar
          </button>
        </div>
      </div>
    )
  return (
    <>
      <button type="button" className="botao largo" onClick={montar} disabled={estado === 'gerando'}>
        <Icone nome="relatorio" tam={20} /> {estado === 'gerando' ? 'Montando o PDF…' : rotulo}
      </button>
      {estado === 'erro' && <p className="aviso erro">Não deu para gerar o PDF. Tente de novo.</p>}
    </>
  )
}

