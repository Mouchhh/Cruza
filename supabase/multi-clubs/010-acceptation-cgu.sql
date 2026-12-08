-- Cruza - Multi-clubs uniquement (nzmkeylibdcqmgqopesu). Preuve d'acceptation des CGU.
-- Remplace supabase/club-terms-acceptance.sql, écrit pour l'ancien projet : NE PAS lancer l'ancien script ici.
-- Réexécutable. Ne modifie aucun compte existant et ne bloque aucune création de compte :
-- un compte sans preuve est simplement « à accepter » (voir la vue club_terms_pending).
-- À lancer APRÈS 001 et 004. Sauvegarde avant (voir README).
begin;

do $$
begin
 if to_regclass('public.cruza_memberships') is null then
  raise exception 'Ouvrez le projet Cruza - Multi-clubs (nzmkeylibdcqmgqopesu) avant de lancer ce script.';
 end if;
end;
$$;

-- Nettoyage de l'ancien blocage s'il avait été installé par erreur sur ce projet (sans effet sinon).
drop trigger if exists club_registration_terms_check on auth.users;
drop function if exists public.club_require_terms();

create table if not exists public.club_terms_acceptances (
 user_id uuid not null references auth.users(id) on delete cascade,
 version text not null check (length(version) between 1 and 40),
 accepted_at timestamptz not null default now(),
 primary key (user_id, version)
);
alter table public.club_terms_acceptances enable row level security;
revoke all on public.club_terms_acceptances from public, anon, authenticated;
grant select on public.club_terms_acceptances to authenticated;
drop policy if exists club_terms_read_own on public.club_terms_acceptances;
create policy club_terms_read_own on public.club_terms_acceptances for select to authenticated
 using (user_id = (select auth.uid()));

-- Inscription depuis l'appli : si la case était cochée, la preuve (date + version) est gardée.
-- Compte créé à la main par l'admin (aucune information de CGU) : rien n'est enregistré et rien n'est refusé.
-- Cette fonction ne doit jamais empêcher la création d'un compte, d'où le bloc exception.
create or replace function public.club_record_terms() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if coalesce(new.raw_user_meta_data->>'terms_accepted', '') = 'true'
    and length(coalesce(new.raw_user_meta_data->>'terms_version', '')) between 1 and 40 then
  insert into public.club_terms_acceptances(user_id, version)
  values (new.id, new.raw_user_meta_data->>'terms_version')
  on conflict do nothing;
 end if;
 return new;
exception when others then
 return new;
end;
$$;
revoke all on function public.club_record_terms() from public, anon, authenticated;
drop trigger if exists club_registration_terms_record on auth.users;
create trigger club_registration_terms_record after insert on auth.users
 for each row execute function public.club_record_terms();

-- Pour un compte déjà créé : « ai-je accepté cette version ? »
create or replace function public.club_terms_accepted(p_version text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (select 1 from public.club_terms_acceptances
                where user_id = (select auth.uid()) and version = p_version)
$$;

-- Pour un compte déjà créé : enregistrer l'acceptation (date du serveur). Sans effet si déjà fait.
create or replace function public.club_accept_terms(p_version text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 result timestamptz;
begin
 if actor is null then
  raise exception 'Connexion requise' using errcode = '42501';
 end if;
 if length(coalesce(p_version, '')) not between 1 and 40 then
  raise exception 'Version incompatible' using errcode = '22023';
 end if;
 insert into public.club_terms_acceptances(user_id, version) values (actor, p_version)
 on conflict do nothing;
 select accepted_at into result from public.club_terms_acceptances
 where user_id = actor and version = p_version;
 return result;
end;
$$;
revoke all on function public.club_terms_accepted(text), public.club_accept_terms(text) from public, anon;
grant execute on function public.club_terms_accepted(text), public.club_accept_terms(text) to authenticated;

-- Liste « à accepter » pour l'admin (SQL Editor uniquement, aucun accès depuis l'appli).
-- Pour une nouvelle version des CGU, changer le texte 'v0.1-bêta' ci-dessous.
create or replace view public.club_terms_pending as
 select c.name as club, m.role, m.display_name, u.email
 from public.cruza_memberships m
 join public.cruza_clubs c on c.id = m.club_id
 join auth.users u on u.id = m.user_id
 where m.active
   and not exists (select 1 from public.club_terms_acceptances t
                   where t.user_id = m.user_id and t.version = 'v0.1-bêta')
 order by c.name, m.display_name;
revoke all on public.club_terms_pending from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
