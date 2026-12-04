-- =====================================================================
-- Radar no Campo · Migração 0005 (04/12/2026) · Visita planejada antes de executada
-- A visita nasce agendada (data, hora, cliente, área ou talhão, tipo e lembrete)
-- e vira realizada quando o relatório é salvo. Visitas antigas contam como realizadas.
-- É seguro rodar de novo.
-- =====================================================================
alter table public.visitas add column if not exists status text not null default 'realizada';
alter table public.visitas add column if not exists nota_agenda text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'visitas_status_check') then
    alter table public.visitas add constraint visitas_status_check check (status in ('agendada', 'realizada'));
  end if;
end $$;
create index if not exists visitas_agenda_idx on public.visitas (org_id, status, data_hora);
