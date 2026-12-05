-- =====================================================================
-- Radar no Campo · Migração 0008 (05/12/2026) · Editar nome e e-mail
-- Quando a pessoa muda o nome ou confirma um e-mail novo em "Meus dados",
-- a lista da equipe e o acesso de administrador acompanham a mudança.
-- É seguro rodar de novo.
-- =====================================================================
create or replace function public.ao_mudar_usuario()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Nome e e-mail na lista da equipe
  update public.membros
     set nome = coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), nome),
         email = new.email
   where user_id = new.id;
  -- Quem é administrador do produto continua sendo depois de trocar o e-mail
  if new.email is distinct from old.email and old.email is not null and new.email is not null then
    update public.super_admins set email = new.email where lower(email) = lower(old.email)
      and not exists (select 1 from public.super_admins s where lower(s.email) = lower(new.email));
  end if;
  return new;
end $$;

drop trigger if exists trg_ao_mudar_usuario on auth.users;
create trigger trg_ao_mudar_usuario
  after update of email, raw_user_meta_data on auth.users
  for each row execute function public.ao_mudar_usuario();
