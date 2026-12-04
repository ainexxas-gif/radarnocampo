-- =====================================================================
-- Radar no Campo · Migração 0006 (04/12/2026) · Análise de solo e recomendação
-- Um laudo por área ou talhão (camadas 0-20 e 20-40) e a recomendação
-- revisada pelo consultor (calagem, gessagem e, depois, adubação).
-- É seguro rodar de novo.
-- =====================================================================
create table if not exists public.analises_solo (
  id uuid primary key,
  org_id uuid not null references public.organizacoes (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id),
  propriedade_id uuid not null references public.propriedades (id),
  talhao_id uuid references public.talhoes (id),
  safra text,
  cultura text,
  data_coleta date,
  laboratorio text,
  identificacao text,
  camadas jsonb not null default '{}'::jsonb,
  recomendacao jsonb,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists analises_solo_org_updated_idx on public.analises_solo (org_id, updated_at);
create index if not exists analises_solo_prop_idx on public.analises_solo (propriedade_id);

drop trigger if exists trg_analises_solo_updated on public.analises_solo;
create trigger trg_analises_solo_updated before insert or update on public.analises_solo
  for each row execute function public.marcar_atualizacao();

alter table public.analises_solo enable row level security;
drop policy if exists "analises_solo: ler da minha empresa" on public.analises_solo;
create policy "analises_solo: ler da minha empresa" on public.analises_solo for select to authenticated
  using (org_id in (select public.minhas_orgs()));
drop policy if exists "analises_solo: criar na minha empresa" on public.analises_solo;
create policy "analises_solo: criar na minha empresa" on public.analises_solo for insert to authenticated
  with check (org_id in (select public.minhas_orgs()));
drop policy if exists "analises_solo: editar da minha empresa" on public.analises_solo;
create policy "analises_solo: editar da minha empresa" on public.analises_solo for update to authenticated
  using (org_id in (select public.minhas_orgs()))
  with check (org_id in (select public.minhas_orgs()));
