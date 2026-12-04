# Radar no Campo

App de campo para agrônomos consultores e equipes técnicas de revendas: clientes, propriedades, talhões e
visitas técnicas, **funcionando sem sinal** e sincronizando quando a internet volta.

É um PWA (app que roda no navegador e se instala na tela inicial do celular), sem precisar de loja de apps.

## O que já tem (versão 0.4)

- **Áreas da safra:** numa tela só o técnico cadastra o produtor, a propriedade (safra, cultura principal, área,
  sede pelo GPS) e, se quiser, já divide em **talhões** (nome, hectares e cultura).
- A visita acontece **na propriedade inteira** ou **num talhão**: atalhos "Visitar" em cada talhão e a pergunta
  "Onde é a visita?" ao abrir uma visita nova.
- Início com ações rápidas, clima da região, **cobertura da safra** (áreas visitadas no mês), próximas visitas e áreas.
- Cadastro de **produtores** (CPF/CNPJ, telefone com atalho para WhatsApp, município/UF).
- **Visitas** técnica, de relacionamento ou de negócio, com **check-in por GPS**, aviso se estiver a mais de 2 km
  da sede, estádio da cultura, observações, recomendações, produtos de interesse, valor estimado, próxima visita
  e **fotos** (comprimidas no aparelho).
- Resumo da visita enviado por **WhatsApp** com um toque.
- **Offline de verdade:** tudo é salvo no celular (IndexedDB) e enviado ao Supabase quando houver sinal.
  O selo no topo mostra o que falta enviar.
- **Acesso por convite:** painel do administrador para criar empresas clientes, limite de usuários por plano,
  suspender/reativar; o admin da empresa convida os técnicos. Login por e-mail e senha, com "esqueci minha senha".
  Dados separados por empresa (RLS no Supabase).

## Próximas etapas

1. Análise de solo e recomendação de **calagem, gessagem e adubação** (Embrapa Cerrados e Boletim 100/IAC), com memória de cálculo.
2. Relatório em **PDF** com a marca do consultor.
3. Contorno do talhão no mapa e importação de KML.
4. Convite de técnicos (RTVs) para a mesma empresa e painel do gestor.

## Configurar e publicar

- [docs/SUPABASE.md](docs/SUPABASE.md) — criar o banco no Supabase (passo a passo).
- [docs/CONVITES.md](docs/CONVITES.md) — acesso por convite, sua conta de administrador e a função de convites.
- [docs/PUBLICAR.md](docs/PUBLICAR.md) — publicar no Render e instalar no celular.

## Para desenvolvedores

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm run build    # gera a pasta dist/
```

Variáveis (opcionais, em `.env.local`): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
Sem elas, o app funciona só no aparelho e permite colar a conexão na tela **Conta**.

Estrutura:

- `src/db.ts` — banco local (Dexie/IndexedDB). Todo registro tem `id` (UUID gerado no aparelho), `org_id`,
  `updated_at`, `deleted_at` (exclusão lógica) e `_sync` (pendente de envio).
- `src/sync.ts` — sincronização: envia o que está pendente (upsert), depois baixa o que mudou no servidor desde
  o último `updated_at`. Edição local pendente vence a do servidor.
- `supabase/migrations/` — SQL do banco, para rodar em ordem.
