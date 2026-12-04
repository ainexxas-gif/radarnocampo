# Passo a passo: publicar o app no Render (grátis)

Isso coloca o Radar no Campo num endereço de internet (ex.: `radarnocampo.onrender.com`), que você abre no celular
e instala na tela inicial. Toda vez que o código mudar no GitHub, o Render atualiza o app sozinho.

O app é um **site estático**: no Render ele não "dorme" e não tem custo no plano grátis.

## 1. Criar o site

1. Entre em <https://dashboard.render.com> (pode entrar com a conta do GitHub).
2. Clique em **+ New** → **Static Site**.
3. Escolha o repositório **radarnocampo** e clique em **Connect**.
   (Se não aparecer, clique em *Configure account* / *Configure GitHub* e libere o repositório.)

## 2. Preencher a tela de configuração

| Campo | O que colocar |
| --- | --- |
| **Name** | `radarnocampo` (vira o endereço `radarnocampo.onrender.com`) |
| **Branch** | `main` |
| **Root Directory** | deixe vazio |
| **Build Command** | `npm ci && npm run build` |
| **Publish Directory** | `dist` |

- **Não precisa** criar variáveis de ambiente: o endereço e a chave **pública** do Supabase já estão no arquivo
  `.env.production` do repositório.
- **Não precisa** de regra de *Redirects/Rewrites*: o app usa endereços com `#` (ex.: `/#/areas`), que funcionam em site estático.
- A versão do Node (22) já está no arquivo `.node-version`.

Clique em **Deploy Static Site** e espere 1 a 3 minutos, até aparecer **Live**.

## 3. Avisar o Supabase do endereço novo

1. Copie o endereço que aparece no topo da página do site no Render (ex.: `https://radarnocampo.onrender.com`).
2. No Supabase: **Authentication → URL Configuration**.
3. Em **Site URL**, cole esse endereço e clique em **Save**. É para onde o link de confirmação de e-mail leva.

## 4. Usar no celular

1. Abra o endereço no celular (Chrome no Android, Safari no iPhone).
2. Vá em **Conta → Criar conta**, crie seu usuário e entre.
3. Instale na tela inicial:
   - **Android (Chrome):** menu ⋮ → **Instalar app** (ou *Adicionar à tela inicial*).
   - **iPhone (Safari):** botão de compartilhar → **Adicionar à Tela de Início**.

Depois de entrar uma vez, o app funciona sem sinal e envia tudo quando a internet volta.

## Se der erro no deploy

Abra a aba **Logs** do site no Render, tire um print das últimas linhas e me mande.
