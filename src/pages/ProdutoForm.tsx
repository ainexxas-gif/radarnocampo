import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useVoltar } from '../navegacao'
import { db, novoId, salvar, type CategoriaProduto, type ProdutoCad } from '../db'
import { excluirComDesfazer } from '../avisos'
import { BotaoConfirmar, Campo, Complemento, TopoBranco } from '../components/ui'
import { Icone } from '../components/Icone'
import { CATEGORIAS } from '../produtos'
import { txt } from '../util'

/** Cadastrar ou editar um produto (nome, ativo, fornecedor e dose por hectare). */
export default function ProdutoForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const { concluir } = useVoltar()
  const volta = qs.get('volta')
  const [f, setF] = useState({ categoria: (qs.get('categoria') as CategoriaProduto) || 'herbicida', nome: qs.get('nome') ?? '', ativo: '', fornecedor: '', dose_ha: '', observacoes: '' })
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))
  useEffect(() => {
    if (!id) return
    db.produtos.get(id).then((p) => p && setF({ categoria: p.categoria, nome: p.nome, ativo: p.ativo ?? '', fornecedor: p.fornecedor ?? '', dose_ha: p.dose_ha ?? '', observacoes: p.observacoes ?? '' }))
  }, [id])
  const voltar = volta ? `/${volta}` : `/agronomica?cat=${f.categoria}`
  const variedade = f.categoria === 'variedade'
  const adubo = f.categoria === 'adubo'

  async function gravar() {
    if (!f.nome.trim()) return
    await salvar<ProdutoCad>('produtos', {
      id: id ?? novoId(),
      categoria: f.categoria,
      nome: f.nome.trim(),
      ativo: txt(f.ativo),
      fornecedor: txt(f.fornecedor),
      dose_ha: txt(f.dose_ha),
      observacoes: txt(f.observacoes),
    })
    concluir(voltar)
  }

  return (
    <form
      className="tela"
      onSubmit={(e) => {
        e.preventDefault()
        gravar()
      }}
    >
      <TopoBranco titulo={id ? 'Editar produto' : 'Novo produto'} sub="Fica disponível nas recomendações e relatórios" voltar={voltar} />
      <div className="miolo form pilha">
        <div className="bloco">
          <span className="bloco-titulo">
            <b>Grupo</b>
          </span>
          <div className="escolhas n3">
            {CATEGORIAS.map((c) => (
              <button type="button" key={c.id} className={f.categoria === c.id ? 'on' : ''} onClick={() => set('categoria')(c.id)}>
                {c.um}
              </button>
            ))}
          </div>
        </div>
        <div className="bloco">
          <Campo rotulo={variedade ? 'Nome da variedade' : 'Nome do produto'} valor={f.nome} onChange={set('nome')} obrigatorio placeholder={variedade ? 'Ex.: BRS 1074' : adubo ? 'Ex.: MAP' : 'Ex.: 2,4-D'} />
          <Campo
            rotulo={variedade ? 'Obtentora / ciclo' : adubo ? 'Formulação (N-P-K)' : 'Ativo / composição'}
            valor={f.ativo}
            onChange={set('ativo')}
            placeholder={variedade ? 'Ex.: Embrapa · ciclo 110 dias' : adubo ? 'Ex.: 11-52-00' : 'Ex.: 2,4-D 670 g/L'}
          />
          <Campo rotulo="Fornecedor" valor={f.fornecedor} onChange={set('fornecedor')} placeholder="Ex.: Nortox" />
          <Campo
            rotulo={variedade ? 'População recomendada' : 'Dose recomendada por ha'}
            valor={f.dose_ha}
            onChange={set('dose_ha')}
            placeholder={variedade ? 'Ex.: 300 mil plantas/ha' : 'Ex.: 1,5 L/ha'}
            dica={variedade ? undefined : 'Para aplicação tratorizada'}
          />
        </div>
        <Complemento titulo="Observação" sub="Opcional" valor={f.observacoes} onChange={set('observacoes')} placeholder="Ex.: carência, compatibilidade, restrições" />
        {id && (
          <BotaoConfirmar
            rotulo="Excluir produto"
            onConfirmar={async () => {
              await excluirComDesfazer('produtos', id, 'Produto excluído.')
              concluir(voltar)
            }}
          />
        )}
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button type="submit" className="botao largo sinal" disabled={!f.nome.trim()}>
            <Icone nome="check" tam={18} /> Salvar produto
          </button>
        </div>
      </div>
    </form>
  )
}
