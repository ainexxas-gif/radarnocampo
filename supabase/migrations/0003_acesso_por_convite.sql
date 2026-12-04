-- =====================================================================
-- Radar no Campo · Migração 0003 (04/12/2026) · Acesso por convite
-- Só entra quem foi convidado:
--   * o dono do Radar no Campo (super-admin) cria a empresa do cliente e
--     convida o responsável por e-mail;
--   * o admin da empresa convida os próprios técnicos;
--   * empresa suspensa (ex.: não pagou) perde o acesso aos dados na hora.
-- Antes de rodar: troque SEU_EMAIL_AQUI (perto do fim) pelo seu e-mail.
-- É seguro rodar de novo.
-- =====================================================================

-- ---------- Empresa: plano, limite de usuários e situação ----------
alter table public.organizacoes add column if not exists plano text not null default 'consultor';
alter table public.organizacoes add column if not exists limite_usuarios int not null default 1;
alter table public.organizacoes add column if not exists ativo boolean not null default true;
alter table public.organizacoes add column if not exists criado_por uuid references auth.users(id);

alter table public.membros add column if not exists email text;

-- ---------- Donos do produto (super-admins) ----------
create table if not exists public.super_admins (
  email text primary key
);
alter table public.super_admins enable row level security;
revoke all on public.super_admins from anon, authenticated;

create or replace function public.sou_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.super_admins where lower(email) = lower(auth.jwt() ->> 'email')) $$;

-- Só empresas ATIVAS liberam dados (suspender = cortar acesso).
create or replace function public.minhas_orgs()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select m.org_id from public.membros m
  join public.organizacoes o on o.id = m.org_id and o.ativo
  where m.user_id = auth.uid()
$$;

create or replace function public.sou_admin_da(org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.membros where org_id = org and user_id = auth.uid() and papel = 'admin')
$$;

-- ---------- Convites pendentes ----------
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  email text not null,
  nome text,
  papel text not null default 'tecnico' check (papel in ('admin','gestor','tecnico','assistente')),
  convidado_por uuid references auth.users(id),
  aceito_em timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists convites_pendente_unico on public.convites (lower(email)) where aceito_em is null;
alter table public.convites enable row level security;

drop policy if exists "convites: ver da minha empresa" on public.convites;
create policy "convites: ver da minha empresa" on public.convites for select to authenticated
  using (public.sou_super_admin() or public.sou_admin_da(org_id));
drop policy if exists "convites: cancelar da minha empresa" on public.convites;
create policy "convites: cancelar da minha empresa" on public.convites for delete to authenticated
  using (aceito_em is null and (public.sou_super_admin() or public.sou_admin_da(org_id)));
grant select, delete on public.convites to authenticated;

-- ---------- Nova conta: só entra se tiver convite ----------
-- (Substitui a regra antiga, que criava uma empresa para qualquer cadastro.)
create or replace function public.ao_criar_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  c public.convites;
  nova_org uuid;
  nome_usuario text := coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1));
begin
  select * into c from public.convites
   where lower(email) = lower(new.email) and aceito_em is null
   order by created_at desc limit 1;
  if found then
    insert into public.membros (org_id, user_id, papel, nome, email)
    values (c.org_id, new.id, c.papel, coalesce(c.nome, nome_usuario), new.email)
    on conflict (org_id, user_id) do nothing;
    update public.convites set aceito_em = now() where id = c.id;
  elsif exists (select 1 from public.super_admins where lower(email) = lower(new.email)) then
    -- O dono do produto ganha a própria empresa para usar o app também.
    insert into public.organizacoes (nome, plano, limite_usuarios) values (nome_usuario, 'interno', 50) returning id into nova_org;
    insert into public.membros (org_id, user_id, papel, nome, email) values (nova_org, new.id, 'admin', nome_usuario, new.email);
  end if;
  -- Sem convite: a conta existe, mas não enxerga nenhum dado.
  return new;
end $$;

-- ---------- Regras de leitura/edição de empresas e membros ----------
drop policy if exists "organizacoes: admin renomeia" on public.organizacoes;
create policy "organizacoes: admin renomeia" on public.organizacoes for update to authenticated
  using (public.sou_super_admin() or public.sou_admin_da(id));
-- Só o super-admin muda plano, limite e situação (o admin da empresa só muda o nome).
create or replace function public.proteger_organizacao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_super_admin() and coalesce(auth.role(), '') = 'authenticated' then
    new.plano := old.plano;
    new.limite_usuarios := old.limite_usuarios;
    new.ativo := old.ativo;
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_organizacao on public.organizacoes;
create trigger trg_proteger_organizacao before update on public.organizacoes
  for each row execute function public.proteger_organizacao();

drop policy if exists "membros: admin remove" on public.membros;
create policy "membros: admin remove" on public.membros for delete to authenticated
  using (user_id <> auth.uid() and (public.sou_super_admin() or public.sou_admin_da(org_id)));
grant select, update on public.organizacoes to authenticated;
grant select, delete on public.membros to authenticated;
grant execute on function public.sou_super_admin() to authenticated;
grant execute on function public.sou_admin_da(uuid) to authenticated;

-- "membros: ver colegas" consulta a própria tabela; a função evita recursão.
create or replace function public.orgs_do_usuario()
returns setof uuid language sql stable security definer set search_path = public
as $$ select org_id from public.membros where user_id = auth.uid() $$;
drop policy if exists "membros: ver colegas" on public.membros;
create policy "membros: ver colegas" on public.membros for select to authenticated
  using (public.sou_super_admin() or org_id in (select public.orgs_do_usuario()));
drop policy if exists "organizacoes: ver as minhas" on public.organizacoes;
create policy "organizacoes: ver as minhas" on public.organizacoes for select to authenticated
  using (public.sou_super_admin() or id in (select public.orgs_do_usuario()));
grant execute on function public.orgs_do_usuario() to authenticated;

-- Preenche o e-mail dos membros que já existiam.
update public.membros m set email = u.email from auth.users u where u.id = m.user_id and m.email is null;

-- ---------- VOCÊ é o super-admin ----------
-- Troque SEU_EMAIL_AQUI pelo e-mail com que você entra no app (mantenha as aspas).
insert into public.super_admins (email)
select lower(e) from (values ('SEU_EMAIL_AQUI')) v(e) where e <> 'SEU_EMAIL_AQUI'
on conflict do nothing;

-- Se você já tinha criado sua conta antes, ela já tem empresa. Se não tinha,
-- ao entrar pela primeira vez (convite ou "Add user" no Supabase) ela é criada.
