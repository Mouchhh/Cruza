begin;

create table if not exists public.cruza_affiliation_requests (
 club_id uuid not null references public.cruza_clubs(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check (status in ('pending','approved','refused')),
 requested_at timestamptz not null default now(),
 decided_at timestamptz,
 primary key (club_id,user_id)
);
alter table public.cruza_affiliation_requests enable row level security;
revoke all on public.cruza_affiliation_requests from public, anon, authenticated;

create or replace function public.cruza_my_affiliation(p_club uuid, p_submit boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 account_id uuid := auth.uid();
 club_name text;
 state text;
begin
 if not exists (
  select 1 from public.cruza_clubs c join auth.users u on u.id = c.trial_owner_id
  where u.id = account_id and u.email_confirmed_at is not null
    and public.cruza_role(c.id) = 'educateur'
 ) then return null; end if;
 select c.name into club_name from public.cruza_clubs c
 where c.id=p_club and c.active and c.trial_owner_id is null;
 if not found then return null; end if;

 if p_submit and not exists (
  select 1 from public.cruza_memberships where club_id=p_club and user_id=account_id
 ) then
  insert into public.cruza_affiliation_requests(club_id,user_id)
  values (p_club,account_id) on conflict do nothing;
 end if;

 select case when m.active then 'approved' else 'unavailable' end into state
 from public.cruza_memberships m where m.club_id=p_club and m.user_id=account_id;
 if not found then
  select r.status into state from public.cruza_affiliation_requests r
  where r.club_id=p_club and r.user_id=account_id;
 end if;
 return jsonb_build_object('club',club_name,'status',coalesce(state,'none'));
end;
$$;

create or replace function public.cruza_pending_affiliations()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare target uuid := public.cruza_requested_club();
begin
 if public.club_management_access_info()->>'role' is distinct from 'director'
    or public.cruza_role(target) is null then
  raise exception 'Accès direction requis' using errcode='42501';
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object('id',r.user_id,'email',u.email,
   'name',m.display_name,'requested_at',r.requested_at) order by r.requested_at)
  from public.cruza_affiliation_requests r
  join auth.users u on u.id=r.user_id
  join public.cruza_clubs c on c.trial_owner_id=r.user_id
  join public.cruza_memberships m on m.club_id=c.id and m.user_id=r.user_id
  where r.club_id=target and r.status='pending'
 ), '[]'::jsonb);
end;
$$;

create or replace function public.cruza_decide_affiliation(p_user uuid,p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
 target uuid := public.cruza_requested_club();
 applicant_name text;
begin
 if public.club_management_access_info()->>'role' is distinct from 'director'
    or public.cruza_role(target) is null then
  raise exception 'Accès direction requis' using errcode='42501';
 end if;
 if p_accept is null then raise exception 'Décision requise' using errcode='22023'; end if;
 update public.cruza_affiliation_requests
 set status=case when p_accept then 'approved' else 'refused' end, decided_at=now()
 where club_id=target and user_id=p_user and status='pending';
 if not found then raise exception 'Demande déjà traitée ou indisponible' using errcode='22023'; end if;
 if p_accept then
  select m.display_name into applicant_name
  from public.cruza_clubs c join public.cruza_memberships m
   on m.club_id=c.id and m.user_id=p_user
  join auth.users u on u.id=p_user and u.email_confirmed_at is not null
  where c.trial_owner_id=p_user and c.active and m.active;
  if not found then raise exception 'Compte éducateur indisponible' using errcode='22023'; end if;
  insert into public.cruza_memberships(club_id,user_id,role,display_name)
  values(target,p_user,'educateur',applicant_name) on conflict do nothing;
  if not exists (select 1 from public.cruza_memberships
   where club_id=target and user_id=p_user and active) then
   raise exception 'Accès précédemment désactivé' using errcode='22023';
  end if;
 end if;
end;
$$;

revoke all on function public.cruza_my_affiliation(uuid,boolean),
 public.cruza_pending_affiliations(),public.cruza_decide_affiliation(uuid,boolean)
 from public,anon,authenticated;
grant execute on function public.cruza_my_affiliation(uuid,boolean),
 public.cruza_pending_affiliations(),public.cruza_decide_affiliation(uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
