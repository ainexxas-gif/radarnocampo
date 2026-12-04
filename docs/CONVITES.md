# Acesso por convite: passo a passo no Supabase

Depois disso, **ninguém cria conta sozinho**. Quem compra recebe um convite por e-mail, cria a senha e entra.
Você (dono do Radar no Campo) é o **super-admin**: cria as empresas clientes e pode suspender quem não pagou.
O admin de cada empresa (ex.: gerente da revenda) convida os próprios técnicos, até o limite do plano.

Faça **na ordem**:

## 1. Rodar o SQL 0003

1. Supabase → **SQL Editor → New query**.
2. Cole o arquivo `supabase/migrations/0003_acesso_por_convite.sql`.
3. Perto do fim, troque `SEU_EMAIL_AQUI` pelo seu e-mail (o que você vai usar para entrar).
4. Clique em **Run**. Deve aparecer *Success*.

## 2. Fechar o cadastro aberto

**Authentication → Sign In / Providers** → desligue **Allow new users to sign up** → **Save**.
(Convites continuam funcionando normalmente.)

## 3. Criar a sua conta

1. **Authentication → Users → Add user → Create new user**.
2. Coloque seu e-mail e uma senha, deixe marcado **Auto Confirm User** e clique em **Create user**.
3. Pronto: como seu e-mail é super-admin, o banco já cria a sua empresa. Entre no app com esse e-mail e senha.
   Em **Conta** vai aparecer **Painel do administrador**.

## 4. Publicar a função que envia os convites

1. **Edge Functions → Deploy a new function → Via Editor**.
2. Nome da função: `convidar` (exatamente assim).
3. Apague o exemplo, cole todo o arquivo `supabase/functions/convidar/index.ts` e clique em **Deploy**.
4. Depois de publicar, abra a função `convidar` → aba **Details** e **desligue "Verify JWT with legacy secret"**
   (a própria função confere quem está pedindo). Clique em **Save**. Sem isso, projetos com as chaves novas
   (`sb_publishable_…`) recusam o convite com "Edge Function returned a non-2xx status code".
5. Não precisa criar segredo nenhum: a função já recebe do Supabase o que precisa.

## 5. Endereço do app para os links do e-mail

**Authentication → URL Configuration**:
- **Site URL:** o endereço do app no Render (ex.: `https://radarnocampo.onrender.com`).
- **Redirect URLs → Add URL:** o mesmo endereço com `/**` no fim (ex.: `https://radarnocampo.onrender.com/**`).

## 6. E-mail de verdade para os clientes (antes de vender)

O e-mail que vem de fábrica no Supabase só entrega para os e-mails da **sua equipe no Supabase** e tem limite baixo
por hora. Serve para testar convidando você mesmo. Para mandar convite para clientes, configure um provedor de
e-mail (ex.: Resend, tem plano grátis) em **Authentication → Emails → SMTP Settings**. Eu te passo esse passo quando
for a hora.

## Como usar no dia a dia

- **Vendeu:** Conta → Painel do administrador → *Nova empresa cliente* (nome, e-mail do responsável, plano e
  quantos usuários) → *Criar empresa e enviar convite*.
- **Não pagou:** no painel, *Suspender acesso*. A empresa para de ver os dados na hora; *Reativar* devolve tudo.
- **Revenda com equipe:** o responsável entra e vai em Conta → Minha equipe → *Enviar convite* para cada técnico.
- **Esqueceu a senha:** na tela de entrar, *Esqueci minha senha*.
