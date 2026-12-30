begin;
create table if not exists public.cruza_week_templates (
 club_id uuid not null,
 owner_id uuid not null default auth.uid(),
 team_id text not null check(length(team_id) between 1 and 100),
 plan jsonb not null check(jsonb_typeof(plan)='object' and octet_length(plan::text)<=1000000),
 primary key(club_id,owner_id,team_id),
 foreign key(club_id,owner_id) references public.cruza_memberships(club_id,user_id) on delete cascade
);
alter table public.cruza_week_templates enable row level security;
revoke all on public.cruza_week_templates from public,anon,authenticated;
grant select,insert,update on public.cruza_week_templates to authenticated;
create policy own_week_template on public.cruza_week_templates to authenticated
 using (owner_id=auth.uid() and public.cruza_role(club_id) is not null)
 with check (owner_id=auth.uid() and public.cruza_role(club_id) is not null);
commit;
