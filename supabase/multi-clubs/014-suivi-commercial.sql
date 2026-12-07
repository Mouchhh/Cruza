begin;
create table if not exists public.cruza_commercial_access (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.cruza_commercial_access enable row level security;
revoke all on public.cruza_commercial_access from public,anon,authenticated;

insert into public.cruza_commercial_access
 select id from auth.users
 where lower(email) in ('mouchetenzo@gmail.com','hugomtts22@gmail.com') and email_confirmed_at is not null
 on conflict do nothing;

create or replace function public.cruza_commercial_allowed() returns boolean
language sql stable security definer set search_path=''
as $$ select exists(select from public.cruza_commercial_access where user_id=auth.uid()) $$;
revoke all on function public.cruza_commercial_allowed() from public,anon;
grant execute on function public.cruza_commercial_allowed() to authenticated;

create table if not exists public.cruza_commercial_leads (
 email text primary key check (length(email) between 3 and 254 and email=lower(btrim(email))),
 name text not null default '' check (length(name)<=100),
 source text not null default 'Non attribué' check (source in ('Non attribué','Instagram','TikTok','Facebook','YouTube','Site vitrine','Recommandation','Autre')),
 stage text not null default 'Nouveau' check (stage in ('Nouveau','À relancer','En discussion','Converti','Clos')),
 follow_up date
);
alter table public.cruza_commercial_leads enable row level security;
revoke all on public.cruza_commercial_leads from public,anon,authenticated;
grant select,insert,update on public.cruza_commercial_leads to authenticated;
drop policy if exists commercial_team on public.cruza_commercial_leads;
create policy commercial_team on public.cruza_commercial_leads for all to authenticated
 using (public.cruza_commercial_allowed()) with check (public.cruza_commercial_allowed());

create or replace function public.cruza_commercial_trials()
returns table(email text,name text,signup_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if not public.cruza_commercial_allowed() then raise insufficient_privilege; end if;
 return query
 select lower(u.email)::text,
  left(concat_ws(' ',u.raw_user_meta_data->>'first_name',u.raw_user_meta_data->>'last_name'),100),
  u.created_at
 from auth.users u
 where u.email_confirmed_at is not null and u.email is not null
 and exists(select from public.cruza_clubs c where c.trial_owner_id=u.id and c.active);
end;
$$;
revoke all on function public.cruza_commercial_trials() from public,anon;
grant execute on function public.cruza_commercial_trials() to authenticated;
notify pgrst,'reload schema';
commit;
