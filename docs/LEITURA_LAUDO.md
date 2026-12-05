# Ler laudo pela foto: como ligar (OpenAI)

O botão "Ler laudo pela foto" (na calculadora de correção) manda a foto ou o PDF do laudo
para a função `ler-laudo` no Supabase. A função usa a API da OpenAI para ler os números
e devolve tudo convertido para as unidades do app. Quem usa sempre confere antes de salvar.

Importante: a assinatura do ChatGPT (Plus/Pro) **não** cobre a API. A API é cobrada à parte,
por uso, em platform.openai.com. Custo aproximado: R$ 0,10 a R$ 0,20 por laudo lido.
Só funciona com internet.

## 1. Criar a chave na OpenAI
1. Entre em https://platform.openai.com com a mesma conta do ChatGPT.
2. Em **Settings → Billing**, adicione crédito (US$ 5 dá para muitas leituras).
3. Em **Settings → Limits**, coloque um limite de gasto mensal (ex.: US$ 20), por segurança.
4. Em **API keys → Create new secret key**, dê o nome `radar-no-campo` e copie a chave (começa com `sk-`).
   Não mande essa chave para ninguém, nem no chat.

## 2. Guardar a chave no Supabase
1. No Supabase, abra **Edge Functions → Secrets**.
2. Clique em **Add new secret**: nome `OPENAI_API_KEY`, valor = a chave copiada. Salve.

## 3. Publicar a função
1. **Edge Functions → Deploy a new function → Via Editor**.
2. Nome: `ler-laudo` (exatamente assim).
3. Apague o código de exemplo, cole todo o conteúdo do arquivo `funcao_ler_laudo.ts` e clique em **Deploy**.
4. Na aba **Details** da função, desligue **Verify JWT with legacy secret** e salve
   (a própria função confere se a pessoa está logada no app).

## 4. Testar
No app: Agronômica → Calculadora → Nova recomendação → **Ler laudo pela foto**.
Os campos lidos ficam em verde. Confira e corrija o que precisar antes de salvar.

Se aparecer "Modelo não disponível", crie o segredo `OPENAI_MODELO` com outro modelo da sua conta
(ex.: `gpt-6.2-astra`, mais caro e mais preciso).
