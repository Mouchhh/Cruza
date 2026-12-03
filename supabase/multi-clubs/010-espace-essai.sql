-- Un espace personnel par compte confirmé, provisionné à la première connexion.
begin;

alter table public.cruza_clubs
 add column if not exists trial_owner_id uuid unique;

create or replace function public.cruza_open_trial(p_create boolean default true) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
 account_id uuid := auth.uid();
 space_id uuid;
 profile jsonb;
 display_name text;
begin
 select u.raw_user_meta_data into profile
 from auth.users u
 where u.id = account_id and u.email_confirmed_at is not null;
 if not found then return null; end if;

 select c.id into space_id from public.cruza_clubs c
 where c.trial_owner_id = account_id;
 if found then
  return case when public.cruza_role(space_id) = 'educateur' then space_id end;
 end if;

 if not p_create then return null; end if;

 if profile -> 'terms_accepted' is distinct from 'true'::jsonb
    or nullif(btrim(profile ->> 'terms_version'), '') is null
    or nullif(btrim(profile ->> 'first_name'), '') is null
    or nullif(btrim(profile ->> 'last_name'), '') is null then
  return null;
 end if;

 display_name := left(btrim(profile ->> 'first_name') || ' ' || btrim(profile ->> 'last_name'), 70);
 insert into public.cruza_clubs (slug, name, trial_owner_id)
 values ('essai-' || account_id::text, 'Espace personnel Cruza', account_id)
 on conflict (trial_owner_id) do nothing returning id into space_id;

 if found then
  insert into public.cruza_memberships (club_id, user_id, role, display_name)
  values (space_id, account_id, 'educateur', display_name);
 else
  select c.id into space_id from public.cruza_clubs c where c.trial_owner_id = account_id;
 end if;
 return case when public.cruza_role(space_id) = 'educateur' then space_id end;
end;
$$;

revoke all on function public.cruza_open_trial(boolean) from public, anon, authenticated;
grant execute on function public.cruza_open_trial(boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
