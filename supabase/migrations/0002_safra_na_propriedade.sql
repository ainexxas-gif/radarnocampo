-- =====================================================================
-- Radar no Campo · Migração 0002 (04/12/2026)
-- A propriedade passa a guardar a safra acompanhada e a cultura principal.
-- Assim o consultor pode trabalhar só com a propriedade (sem talhões)
-- e registrar as visitas direto nela. É seguro rodar de novo.
-- =====================================================================
alter table public.propriedades add column if not exists safra text;
alter table public.propriedades add column if not exists cultura text;
