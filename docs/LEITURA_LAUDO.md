# Ler laudo pela foto: como ligar

O botão "Ler laudo pela foto" (na calculadora de correção) manda a foto ou o PDF do laudo
para a função `ler-laudo` no Supabase. A função usa o Claude (Anthropic) para ler os números
e devolve tudo convertido para as unidades do app. Quem usa sempre confere antes de salvar.

Custo aproximado: R$ 0,20 a R$ 0,30 por laudo lido (modelo Claude Opus 5.5), cobrado na conta da Anthropic.
Só funciona com internet.

## 1. Criar a chave na Anthropic
1. Entre em https://platform.claude.com e crie a conta (pode ser com o mesmo e-mail).
2. Em **Billing**, adicione crédito (US$ 5 já dá para centenas de leituras).
3. Em **Limits**, coloque um limite de gasto mensal (ex.: US$ 20), por segurança.
4. Em **API Keys → Create Key**, dê o nome `radar-no-campo` e copie a chave.
   Não mande essa chave para ninguém, nem no chat.

## 2. Guardar a chave no Supabase
1. No Supabase, abra **Edge Functions → Secrets**.
2. Clique em **Add new secret**: nome `ANTHROPIC_API_KEY`, valor = a chave copiada. Salve.

## 3. Publicar a função
1. **Edge Functions → Deploy a new function → Via Editor**.
2. Nome: `ler-laudo` (exatamente assim).
3. Apague o código de exemplo, cole todo o conteúdo do arquivo `funcao_ler_laudo.ts` e clique em **Deploy**.
4. Na aba **Details** da função, desligue **Verify JWT with legacy secret** e salve
   (a própria função confere se a pessoa está logada no app).

## 4. Testar
No app: Agronômica → Calculadora → Nova recomendação → **Ler laudo pela foto**.
Os campos lidos ficam em verde. Confira e corrija o que precisar antes de salvar.

Opcional: para usar um modelo mais barato (Claude Haiku 5.5, ~R$ 0,02 por leitura, erra mais em foto ruim),
crie outro segredo `LAUDO_MODELO` com o valor `claude-haiku-5-5`.
