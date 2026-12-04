# Passo a passo: publicar o app (Vercel, grátis)

Isso coloca o Radar no Campo num endereço de internet (ex.: `radarnocampo.vercel.app`), que você abre no celular
e instala na tela inicial. Toda vez que o código mudar no GitHub, a Vercel atualiza o app sozinha.

## 1. Criar a conta e importar o projeto

1. Entre em <https://vercel.com/signup> e escolha **Continue with GitHub** (use a mesma conta do GitHub).
2. Clique em **Add New…** → **Project**.
3. Na lista, encontre **radarnocampo** e clique em **Import**.
   (Se não aparecer, clique em *Adjust GitHub App Permissions* e libere o repositório.)
4. A Vercel reconhece sozinha que é um projeto **Vite**. Não mude nada em *Build* nem em *Output*.

## 2. Colocar o endereço do Supabase

Ainda na mesma tela, abra **Environment Variables** e adicione duas linhas:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | o **Project URL** do Supabase (ex.: `https://abcdefghijk.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | a **Publishable key** (ou *anon public key*) |

(Veja onde pegar esses valores no passo 4 de [SUPABASE.md](SUPABASE.md).)

## 3. Publicar

1. Clique em **Deploy** e espere 1 minuto.
2. Vai aparecer o endereço do app. Copie e abra no celular.
3. Volte ao Supabase e coloque esse endereço em **Authentication → URL Configuration → Site URL**.

> Se você adicionar ou mudar as variáveis depois, vá em **Deployments**, clique nos três pontinhos da última
> publicação e em **Redeploy**, para o app pegar os valores novos.

## 4. Instalar no celular

- **Android (Chrome):** abra o endereço, toque nos três pontinhos ⋮ e em **Instalar app** (ou *Adicionar à tela inicial*).
- **iPhone (Safari):** abra o endereço, toque em **Compartilhar** e em **Adicionar à Tela de Início**.

Depois de aberto uma vez com internet, o app funciona **sem sinal**. Os dados ficam no celular e sobem sozinhos
quando a internet voltar (o selo no topo mostra quantos registros faltam enviar).
