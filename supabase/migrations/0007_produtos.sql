-- =====================================================================
-- Radar no Campo · Migração 0007 (04/12/2026) · Cadastro de produtos
-- Inseticidas, fungicidas, herbicidas, foliares, adubos e variedades da empresa,
-- cadastrados pelo próprio usuário e usados nos relatórios e recomendações.
-- É seguro rodar de novo.
-- =====================================================================
create table if not exists public.produtos (
  id uuid primary key,
  org_id uuid not null references public.organizacoes (id) on delete cascade,
  categoria text not null,
  nome text not null,
  ativo text,
  fornecedor text,
  dose_ha text,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'produtos_categoria_check') then
    alter table public.produtos add constraint produtos_categoria_check
      check (categoria in ('inseticida', 'fungicida', 'herbicida', 'foliar', 'adubo', 'variedade'));
  end if;
end $$;

create index if not exists produtos_org_updated_idx on public.produtos (org_id, updated_at);

drop trigger if exists trg_produtos_updated on public.produtos;
create trigger trg_produtos_updated before insert or update on public.produtos
  for each row execute function public.marcar_atualizacao();

alter table public.produtos enable row level security;
drop policy if exists "produtos: ler da minha empresa" on public.produtos;
create policy "produtos: ler da minha empresa" on public.produtos for select to authenticated
  using (org_id in (select public.minhas_orgs()));
drop policy if exists "produtos: criar na minha empresa" on public.produtos;
create policy "produtos: criar na minha empresa" on public.produtos for insert to authenticated
  with check (org_id in (select public.minhas_orgs()));
drop policy if exists "produtos: editar da minha empresa" on public.produtos;
create policy "produtos: editar da minha empresa" on public.produtos for update to authenticated
  using (org_id in (select public.minhas_orgs()))
  with check (org_id in (select public.minhas_orgs()));
