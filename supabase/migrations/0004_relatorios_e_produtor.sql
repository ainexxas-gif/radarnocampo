-- =====================================================================
-- Radar no Campo · Migração 0004 (04/12/2026) · Relatório por assunto e cadastro do produtor
-- Visita técnica com assunto (pré-plantio, plantio, stand, pragas...) e as
-- respostas do relatório padrão; check-in e check-out com local e hora.
-- É seguro rodar de novo.
-- =====================================================================
alter table public.visitas add column if not exists assunto text;
alter table public.visitas add column if not exists respostas jsonb;
alter table public.visitas add column if not exists checkin_em timestamptz;
alter table public.visitas add column if not exists checkout_lat double precision;
alter table public.visitas add column if not exists checkout_lng double precision;
alter table public.visitas add column if not exists checkout_em timestamptz;
create index if not exists visitas_assunto_idx on public.visitas (org_id, assunto);

-- ---------- Cadastro completo do produtor ----------
alter table public.clientes add column if not exists status text not null default 'cliente';
alter table public.clientes add column if not exists inscricao_estadual text;
alter table public.clientes add column if not exists cultura_principal text;
alter table public.clientes add column if not exists culturas_secundarias text[];
alter table public.clientes add column if not exists cep text;
alter table public.clientes add column if not exists logradouro text;
alter table public.clientes add column if not exists numero text;
alter table public.clientes add column if not exists bairro text;
alter table public.clientes add column if not exists complemento text;
do $$ begin
  alter table public.clientes add constraint clientes_status_ck check (status in ('cliente','prospect'));
exception when duplicate_object then null; end $$;
