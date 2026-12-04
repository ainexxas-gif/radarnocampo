# Passo a passo: configurar o Supabase do Radar no Campo

O Supabase é o "servidor" do app: guarda os dados de todos os aparelhos, faz o login e guarda as fotos.
Você faz isso **uma vez só**. Leva uns 10 minutos.

> Você nunca precisa mandar senhas ou chaves secretas para ninguém. A única chave que o app usa é a
> **chave pública** (publishable/anon), que é feita para ficar dentro do app.

## 1. Criar o projeto

1. Entre em <https://supabase.com/dashboard> com a sua conta.
2. Clique em **New project**.
3. Preencha:
   - **Name:** `radarnocampo`
   - **Database Password:** clique em *Generate a password* e **guarde num lugar seguro** (você quase nunca vai usar, mas não perca).
   - **Region:** `South America (São Paulo)` — deixa o app mais rápido no Brasil.
4. Clique em **Create new project** e espere 1 a 2 minutos até ficar pronto.

## 2. Criar as tabelas (rodar o SQL)

1. No menu da esquerda, clique em **SQL Editor**.
2. Clique em **New query** (ou no **+**).
3. Abra o arquivo [`supabase/migrations/0001_cadastro_e_visitas.sql`](../supabase/migrations/0001_cadastro_e_visitas.sql)
   aqui no GitHub, clique no botão de **copiar** (ícone de dois quadradinhos, no canto do arquivo) e cole tudo no editor.
4. Clique em **Run** (ou Ctrl+Enter).
5. Deve aparecer **"Success. No rows returned"**. Se o Supabase perguntar sobre "operações destrutivas", pode confirmar:
   o script só apaga e recria as *regras de segurança* dele mesmo, nunca dados.

Para conferir: clique em **Table Editor** no menu. Devem aparecer as tabelas `clientes`, `propriedades`,
`talhoes`, `visitas`, `fotos`, `organizacoes` e `membros`.

> Sempre que eu entregar um arquivo novo nessa pasta (`0002_...sql`, `0003_...sql`), é só repetir este passo com ele,
> **na ordem dos números**.

Arquivos até agora (rode os que ainda não rodou, em ordem; rodar de novo não estraga nada):

| Arquivo | O que faz |
|---|---|
| `0001_cadastro_e_visitas.sql` | Cria as tabelas, as regras de segurança e o local das fotos |
| `0002_safra_na_propriedade.sql` | Guarda a **safra** e a **cultura principal** em cada propriedade (versão 0.4) |
| `0003_acesso_por_convite.sql` | Acesso só por convite, super-admin e suspensão de empresas (veja [CONVITES.md](CONVITES.md)) |
| `0004_relatorios_e_produtor.sql` | Relatório por assunto, check-in/check-out e cadastro completo do produtor (versão 0.7) |

## 3. Ajustar o login por e-mail

1. Menu da esquerda: **Authentication** → **Sign In / Providers** (ou *Providers*).
2. Confira se **Email** está ligado (vem ligado por padrão).
3. Opcional, para testar mais rápido: desligue **Confirm email**. Assim a conta funciona na hora, sem precisar clicar
   no link do e-mail. Quando for abrir para clientes, ligue de novo.
4. Depois que o app estiver publicado (veja [PUBLICAR.md](PUBLICAR.md)), vá em **Authentication** → **URL Configuration**
   e coloque em **Site URL** o endereço do app (ex.: `https://radarnocampo.onrender.com`). É para onde o link de confirmação
   de e-mail leva.

## 4. Pegar o endereço e a chave pública

1. Clique no botão **Connect** no topo da página do projeto (ou vá em **Project Settings** → **API Keys**).
2. Copie dois valores:
   - **Project URL** — algo como `https://abcdefghijk.supabase.co`
   - **Publishable key** (começa com `sb_publishable_...`) — ou, em projetos mais antigos, a **anon public key**
     (um texto longo que começa com `eyJ...`).
3. **Não copie** a `secret key` nem a `service_role`. Essas nunca vão no app.

## 5. Ligar o app ao Supabase

Você tem dois jeitos (escolha um):

- **Jeito rápido (no celular):** abra o app, toque em **Conta**, cole o *Project URL* e a *chave pública* e toque em
  **Salvar conexão**. Depois **Criar conta**. Bom para testar, mas cada aparelho precisa colar uma vez.
- **Jeito definitivo (recomendado):** colocar os dois valores na publicação do app (Render), como explicado em
  [PUBLICAR.md](PUBLICAR.md). Aí ninguém precisa colar nada: é só abrir o app e criar a conta.

## Como funciona a segurança (resumo)

- Cada pessoa que cria conta ganha automaticamente uma **empresa** própria e vira administradora dela.
- Cada registro (cliente, fazenda, talhão, visita, foto) pertence a uma empresa.
- O banco só deixa um usuário ver e alterar dados **da empresa dele** (isso se chama RLS). Testei: um usuário de
  outra empresa não enxerga nem consegue gravar nada na sua.
- Nada é apagado de verdade pelo app: "excluir" marca o registro como excluído, para dar para recuperar se precisar.
