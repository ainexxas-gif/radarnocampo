-- =====================================================================
-- Radar no Campo · Migração 0001
-- Empresas (organizações), membros, clientes, propriedades, talhões,
-- visitas e fotos, com segurança por empresa (RLS) e bucket de fotos.
-- Pode rodar de uma vez no SQL Editor do Supabase. É seguro rodar de novo.
-- =====================================================================

-- ---------- Empresas e membros ----------
create table if not exists public.organizacoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.membros (
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'admin' check (papel in ('admin','gestor','tecnico','assistente')),
  nome text,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

-- Lista as empresas do usuário logado (usada pelas regras de segurança).
create or replace function public.minhas_orgs()
returns setof uuid
language sql stable security definer set search_path = public
as $$ select org_id from public.membros where user_id = auth.uid() $$;

-- Ao criar uma conta, cria automaticamente a empresa dela e a torna admin.
create or replace function public.ao_criar_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  nova_org uuid;
  nome_usuario text := coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1));
begin
  insert into public.organizacoes (nome) values (nome_usuario) returning id into nova_org;
  insert into public.membros (org_id, user_id, papel, nome) values (nova_org, new.id, 'admin', nome_usuario);
  return new;
end $$;

drop trigger if exists trg_ao_criar_usuario on auth.users;
create trigger trg_ao_criar_usuario
  after insert on auth.users
  for each row execute function public.ao_criar_usuario();

-- Data de atualização sempre definida pelo servidor (base da sincronização).
create or replace function public.marcar_atualizacao()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Clientes ----------
create table if not exists public.clientes (
  id uuid primary key,
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  nome text not null,
  cpf_cnpj text,
  telefone text,
  email text,
  municipio text,
  uf text,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Propriedades ----------
create table if not exists public.propriedades (
  id uuid primary key,
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id),
  nome text not null,
  municipio text,
  uf text,
  area_total_ha numeric,
  lat double precision,
  lng double precision,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Talhões ----------
create table if not exists public.talhoes (
  id uuid primary key,
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  propriedade_id uuid not null references public.propriedades(id),
  nome text not null,
  area_ha numeric,
  cultura text,
  safra text,
  lat double precision,
  lng double precision,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Visitas ----------
create table if not exists public.visitas (
  id uuid primary key,
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id),
  propriedade_id uuid references public.propriedades(id),
  talhao_id uuid references public.talhoes(id),
  tipo text not null check (tipo in ('tecnica','relacionamento','negocio')),
  data_hora timestamptz not null,
  checkin_lat double precision,
  checkin_lng double precision,
  checkin_precisao_m numeric,
  estadio text,
  observacoes text,
  recomendacoes text,
  produtos_interesse text,
  valor_estimado numeric,
  proxima_visita date,
  criado_por uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Fotos (registro; o arquivo fica no Storage) ----------
create table if not exists public.fotos (
  id uuid primary key,
  org_id uuid not null references public.organizacoes(id) on delete cascade,
  visita_id uuid not null references public.visitas(id),
  caminho text,
  lat double precision,
  lng double precision,
  tirada_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Índices, gatilhos e segurança (iguais para todas as tabelas) ----------
do $$
declare t text;
begin
  foreach t in array array['clientes','propriedades','talhoes','visitas','fotos'] loop
    execute format('create index if not exists %1$s_org_updated_idx on public.%1$s (org_id, updated_at)', t);
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated before insert or update on public.%1$s
                    for each row execute function public.marcar_atualizacao()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists "%1$s: ler da minha empresa" on public.%1$s', t);
    execute format('create policy "%1$s: ler da minha empresa" on public.%1$s for select to authenticated
                    using (org_id in (select public.minhas_orgs()))', t);
    execute format('drop policy if exists "%1$s: criar na minha empresa" on public.%1$s', t);
    execute format('create policy "%1$s: criar na minha empresa" on public.%1$s for insert to authenticated
                    with check (org_id in (select public.minhas_orgs()))', t);
    execute format('drop policy if exists "%1$s: editar da minha empresa" on public.%1$s', t);
    execute format('create policy "%1$s: editar da minha empresa" on public.%1$s for update to authenticated
                    using (org_id in (select public.minhas_orgs()))
                    with check (org_id in (select public.minhas_orgs()))', t);
  end loop;
end $$;

create index if not exists propriedades_cliente_idx on public.propriedades (cliente_id);
create index if not exists talhoes_propriedade_idx on public.talhoes (propriedade_id);
create index if not exists visitas_cliente_idx on public.visitas (cliente_id);
create index if not exists fotos_visita_idx on public.fotos (visita_id);

alter table public.organizacoes enable row level security;
alter table public.membros enable row level security;

drop policy if exists "organizacoes: ver as minhas" on public.organizacoes;
create policy "organizacoes: ver as minhas" on public.organizacoes for select to authenticated
  using (id in (select public.minhas_orgs()));
drop policy if exists "organizacoes: admin renomeia" on public.organizacoes;
create policy "organizacoes: admin renomeia" on public.organizacoes for update to authenticated
  using (id in (select org_id from public.membros where user_id = auth.uid() and papel = 'admin'));

drop policy if exists "membros: ver colegas" on public.membros;
create policy "membros: ver colegas" on public.membros for select to authenticated
  using (org_id in (select public.minhas_orgs()));

-- ---------- Storage: bucket privado de fotos ----------
-- Caminho dos arquivos: <org_id>/<visita_id>/<foto_id>.jpg
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists "fotos: ler da minha empresa" on storage.objects;
create policy "fotos: ler da minha empresa" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1])::uuid in (select public.minhas_orgs()));

drop policy if exists "fotos: enviar para minha empresa" on storage.objects;
create policy "fotos: enviar para minha empresa" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and ((storage.foldername(name))[1])::uuid in (select public.minhas_orgs()));

drop policy if exists "fotos: substituir da minha empresa" on storage.objects;
create policy "fotos: substituir da minha empresa" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1])::uuid in (select public.minhas_orgs()));

-- ---------- Permissões da API (o app acessa como usuário logado) ----------
grant select, insert, update on public.clientes, public.propriedades, public.talhoes, public.visitas, public.fotos to authenticated;
grant select, update on public.organizacoes to authenticated;
grant select on public.membros to authenticated;
grant execute on function public.minhas_orgs() to authenticated;
