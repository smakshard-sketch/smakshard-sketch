-- ÉCHÉANCE — Administration v3 : notes privées sur les clients, licences et commandes ; sauvegarde du commerce dans « Comptes ».
-- À exécuter UNE fois dans Supabase > SQL Editor (collez tout, puis « Run »). Rejouable sans risque.
-- Prérequis (dans cet ordre) : supabase-echeance.sql, puis commerce-v1.sql (la table de la sauvegarde en ligne du Commerce).
-- Rien n'est effacé. Les notes ne sont lisibles que par les administrateurs (jamais par un client, jamais avec la clé publique).

-- 0. Contrôle du prérequis : un message clair plutôt qu'une erreur obscure.
do $$ begin
  if to_regclass('public.user_commerce_backups') is null then
    raise exception 'Exécutez d''abord le fichier commerce-v1.sql, puis relancez celui-ci.';
  end if;
end $$;

-- 1. Notes privées. Une note par cible : « user:<id du compte> », « lic:<code de licence> » ou « ord:<référence de commande> ».
create table if not exists public.admin_notes (
  target     text primary key check (char_length(target) between 3 and 120),
  note       text not null check (char_length(note) between 1 and 1000),
  updated_at timestamptz not null default now(),
  updated_by text not null default '' check (char_length(updated_by) <= 120)
);
alter table public.admin_notes enable row level security;
drop policy if exists "notes des administrateurs" on public.admin_notes;
create policy "notes des administrateurs" on public.admin_notes
  for all to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());
revoke all on public.admin_notes from anon;
grant select, insert, update, delete on public.admin_notes to authenticated;

-- 2. « Comptes » : on voit aussi si la sauvegarde en ligne du COMMERCE existe et de quand elle date.
--    Jamais son contenu : il est chiffré sur le téléphone de l'utilisateur.
drop function if exists public.admin_users();
create or replace function public.admin_users()
returns table (u_id uuid, u_email text, u_created timestamptz, confirmed boolean, has_backup boolean, backup_at timestamptz, delete_at timestamptz,
               banned boolean, last_sign_in timestamptz, is_admin boolean, has_cbackup boolean, cbackup_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_app_admin() then raise exception 'forbidden'; end if;
  return query
    select u.id, u.email::text, u.created_at, (u.email_confirmed_at is not null), (b.user_id is not null), b.updated_at, d.scheduled_for,
           (u.banned_until is not null and u.banned_until > now()), u.last_sign_in_at,
           exists (select 1 from public.app_admins a where lower(a.email) = lower(u.email)),
           (c.user_id is not null), c.updated_at
    from auth.users u
    left join public.user_backups b on b.user_id = u.id
    left join public.user_commerce_backups c on c.user_id = u.id
    left join public.account_deletions d on d.user_id = u.id
    order by u.created_at desc limit 1000;
end $$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

-- Contrôle : doit afficher « admin_notes | true » (sécurité par ligne active).
select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename = 'admin_notes';
