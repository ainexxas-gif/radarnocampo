import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db, salvar, type Cliente } from '../db'
import { Campo, Complemento, EscolhaUF, TopoBranco } from '../components/ui'
import { txt } from '../util'

export default function ClienteForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const [f, setF] = useState({ nome: '', cpf_cnpj: '', telefone: '', email: '', municipio: '', uf: '', observacoes: '' })
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  useEffect(() => {
    if (!id) return
    db.clientes.get(id).then((c) => {
      if (c)
        setF({
          nome: c.nome,
          cpf_cnpj: c.cpf_cnpj ?? '',
          telefone: c.telefone ?? '',
          email: c.email ?? '',
          municipio: c.municipio ?? '',
          uf: c.uf ?? '',
          observacoes: c.observacoes ?? '',
        })
    })
  }, [id])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const novoId = await salvar<Cliente>('clientes', {
      id,
      nome: f.nome.trim(),
      cpf_cnpj: txt(f.cpf_cnpj),
      telefone: txt(f.telefone),
      email: txt(f.email),
      municipio: txt(f.municipio),
      uf: txt(f.uf),
      observacoes: txt(f.observacoes),
    })
    nav(`/clientes/${novoId}`, { replace: true })
  }

  return (
    <form className="tela" onSubmit={enviar}>
      <TopoBranco titulo={id ? 'Editar cliente' : 'Novo cliente'} voltar={id ? `/clientes/${id}` : '/clientes'} />
      <div className="miolo form pilha">
      <div className="bloco">
        <span className="bloco-titulo"><b>Produtor</b></span>
        <Campo rotulo="Nome do produtor ou empresa" valor={f.nome} onChange={set('nome')} obrigatorio />
        <Campo rotulo="CPF ou CNPJ" valor={f.cpf_cnpj} onChange={set('cpf_cnpj')} modo="numeric" />
      </div>
      <div className="bloco">
        <span className="bloco-titulo"><b>Contato</b></span>
        <Campo rotulo="Telefone / WhatsApp" valor={f.telefone} onChange={set('telefone')} tipo="tel" modo="tel" placeholder="(64) 99999-0000" />
        <Campo rotulo="E-mail" valor={f.email} onChange={set('email')} tipo="email" modo="email" />
        <div className="linha">
          <Campo rotulo="Município" valor={f.municipio} onChange={set('municipio')} />
          <EscolhaUF valor={f.uf} onChange={set('uf')} />
        </div>
      </div>
      <Complemento titulo="Observações" valor={f.observacoes} onChange={set('observacoes')} placeholder="Ex.: prefere contato pela manhã, filho cuida da parte comercial" />
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button className="botao largo" type="submit">
            Salvar cliente
          </button>
        </div>
      </div>
    </form>
  )
}
