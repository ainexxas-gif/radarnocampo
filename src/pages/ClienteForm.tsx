import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db, salvar, type Cliente } from '../db'
import { Campo, Complemento, EscolhaUF, TopoBranco } from '../components/ui'
import { podeUsarRede } from '../offline'
import { CULTURAS, mascaraCep, mascaraCpfCnpj, mascaraTelefone, txt } from '../util'

const vazio = {
  nome: '',
  status: 'prospect' as 'cliente' | 'prospect',
  cpf_cnpj: '',
  inscricao_estadual: '',
  telefone: '',
  email: '',
  cultura_principal: '',
  culturas_secundarias: [] as string[],
  cep: '',
  logradouro: '',
  numero: '',
  bairro: '',
  complemento: '',
  municipio: '',
  uf: '',
  observacoes: '',
}

/** Cadastro do produtor. Só nome e telefone são obrigatórios; o resto dá para completar depois. */
export default function ClienteForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const volta = qs.get('volta')
  const nav = useNavigate()
  const [f, setF] = useState(vazio)
  const [cepMsg, setCepMsg] = useState('')
  const [salvando, setSalvando] = useState(false)
  const set = (k: keyof typeof vazio) => (v: string) => setF((s) => ({ ...s, [k]: v }))

  useEffect(() => {
    if (!id) return
    db.clientes.get(id).then((c) => {
      if (!c) return
      setF({
        nome: c.nome,
        status: c.status ?? 'cliente',
        cpf_cnpj: c.cpf_cnpj ?? '',
        inscricao_estadual: c.inscricao_estadual ?? '',
        telefone: c.telefone ?? '',
        email: c.email ?? '',
        cultura_principal: c.cultura_principal ?? '',
        culturas_secundarias: c.culturas_secundarias ?? [],
        cep: c.cep ?? '',
        logradouro: c.logradouro ?? '',
        numero: c.numero ?? '',
        bairro: c.bairro ?? '',
        complemento: c.complemento ?? '',
        municipio: c.municipio ?? '',
        uf: c.uf ?? '',
        observacoes: c.observacoes ?? '',
      })
    })
  }, [id])

  // CEP completo: preenche rua, bairro, cidade e UF (ViaCEP, grátis) quando há internet
  async function mudarCep(v: string) {
    const cep = mascaraCep(v)
    setF((s) => ({ ...s, cep }))
    const d = cep.replace(/\D/g, '')
    if (d.length !== 8 || !podeUsarRede()) return
    setCepMsg('Buscando endereço…')
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`)
      const j = await r.json()
      if (j.erro) return setCepMsg('CEP não encontrado. Preencha à mão.')
      setF((s) => ({
        ...s,
        logradouro: s.logradouro || j.logradouro || '',
        bairro: s.bairro || j.bairro || '',
        municipio: j.localidade || s.municipio,
        uf: j.uf || s.uf,
      }))
      setCepMsg('')
    } catch {
      setCepMsg('')
    }
  }

  const ok = f.nome.trim().length > 1 && f.telefone.replace(/\D/g, '').length >= 10

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!ok || salvando) return
    setSalvando(true)
    const novoId = await salvar<Cliente>('clientes', {
      id,
      nome: f.nome.trim(),
      status: f.status,
      cpf_cnpj: txt(f.cpf_cnpj),
      inscricao_estadual: txt(f.inscricao_estadual),
      telefone: txt(f.telefone),
      email: txt(f.email),
      cultura_principal: txt(f.cultura_principal),
      culturas_secundarias: f.culturas_secundarias.length ? f.culturas_secundarias : null,
      cep: txt(f.cep),
      logradouro: txt(f.logradouro),
      numero: txt(f.numero),
      bairro: txt(f.bairro),
      complemento: txt(f.complemento),
      municipio: txt(f.municipio),
      uf: txt(f.uf),
      observacoes: txt(f.observacoes),
    })
    if (volta) nav(`/${volta}?cliente=${novoId}`, { replace: true })
    else nav(`/clientes/${novoId}`, { replace: true })
  }

  const secundarias = (c: string) =>
    setF((s) => ({ ...s, culturas_secundarias: s.culturas_secundarias.includes(c) ? s.culturas_secundarias.filter((x) => x !== c) : [...s.culturas_secundarias, c] }))

  return (
    <form className="tela" onSubmit={enviar}>
      <TopoBranco titulo={id ? 'Editar produtor' : 'Novo produtor'} sub="Só nome e telefone são obrigatórios" voltar={id ? `/clientes/${id}` : volta ? `/${volta}` : '/areas'} />
      <div className="miolo form pilha">
        <div className="bloco">
          <span className="bloco-titulo">
            <b>Produtor</b>
          </span>
          <div className="escolhas">
            {(['cliente', 'prospect'] as const).map((st) => (
              <button type="button" key={st} className={f.status === st ? 'on' : ''} aria-pressed={f.status === st} onClick={() => setF((s) => ({ ...s, status: st }))}>
                {st === 'cliente' ? 'Cliente' : 'Prospect'}
              </button>
            ))}
          </div>
          <Campo rotulo="Nome completo" valor={f.nome} onChange={set('nome')} obrigatorio />
          <Campo rotulo="Telefone / WhatsApp" valor={f.telefone} onChange={(v) => set('telefone')(mascaraTelefone(v))} tipo="tel" modo="tel" placeholder="(64) 99999-0000" obrigatorio />
          <Campo rotulo="E-mail" valor={f.email} onChange={set('email')} tipo="email" modo="email" />
          <div className="linha">
            <Campo rotulo="CPF ou CNPJ" valor={f.cpf_cnpj} onChange={(v) => set('cpf_cnpj')(mascaraCpfCnpj(v))} modo="numeric" />
            <Campo rotulo="Inscrição estadual" valor={f.inscricao_estadual} onChange={set('inscricao_estadual')} modo="numeric" />
          </div>
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Culturas</b>
          </span>
          <span className="rotulo-solto">Cultura principal</span>
          <div className="pilulas">
            {CULTURAS.map((c) => (
              <button type="button" key={c} className={f.cultura_principal === c ? 'on' : ''} onClick={() => setF((s) => ({ ...s, cultura_principal: s.cultura_principal === c ? '' : c, culturas_secundarias: s.culturas_secundarias.filter((x) => x !== c) }))}>
                {c}
              </button>
            ))}
          </div>
          <span className="rotulo-solto">Culturas secundárias</span>
          <div className="pilulas">
            {CULTURAS.filter((c) => c !== f.cultura_principal).map((c) => (
              <button type="button" key={c} className={f.culturas_secundarias.includes(c) ? 'on' : ''} onClick={() => secundarias(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="bloco">
          <span className="bloco-titulo">
            <b>Endereço</b>
            <small>Com internet, o CEP preenche o resto</small>
          </span>
          <div className="linha">
            <Campo rotulo="CEP" valor={f.cep} onChange={mudarCep} modo="numeric" placeholder="00000-000" />
            <Campo rotulo="Número" valor={f.numero} onChange={set('numero')} />
          </div>
          {cepMsg && <p className="dica" style={{ textAlign: 'left' }}>{cepMsg}</p>}
          <Campo rotulo="Rua / estrada" valor={f.logradouro} onChange={set('logradouro')} placeholder="Ex.: Rodovia GO-174, km 30" />
          <div className="linha">
            <Campo rotulo="Bairro / localidade" valor={f.bairro} onChange={set('bairro')} />
            <Campo rotulo="Complemento" valor={f.complemento} onChange={set('complemento')} />
          </div>
          <div className="linha">
            <Campo rotulo="Município" valor={f.municipio} onChange={set('municipio')} />
            <EscolhaUF valor={f.uf} onChange={set('uf')} />
          </div>
        </div>

        <Complemento titulo="Observações" valor={f.observacoes} onChange={set('observacoes')} placeholder="Ex.: prefere contato pela manhã, filho cuida da parte comercial" />
      </div>
      <div className="rodape-fixo">
        <div className="miolo">
          <button className="botao largo" type="submit" disabled={!ok || salvando}>
            {volta ? 'Salvar e voltar para a área' : 'Salvar produtor'}
          </button>
        </div>
      </div>
    </form>
  )
}
