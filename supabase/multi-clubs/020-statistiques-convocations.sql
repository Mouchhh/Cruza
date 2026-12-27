begin;
create index if not exists cruza_invites_player_season on public.cruza_invites(club,owner_id,team,player,starts);
create or replace function public.cruza_invite_stats(period_from date,period_to date,coach uuid default null,group_name text default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('total',count(*),'yes',count(*) filter(where i.answer='yes'),
 'no',count(*) filter(where i.answer='no'),'maybe',count(*) filter(where i.answer='maybe'),
 'pending',count(*) filter(where i.answer is null),'seats',coalesce(sum(i.seats),0),
 'rides',count(*) filter(where i.travel='ride'))
 from public.cruza_invites i
 join public.cruza_clubs c on c.id=i.club and c.active
 join public.club_management_access a on a.club_id=i.club and a.user_id=auth.uid()
 join public.cruza_memberships m on m.club_id=a.club_id and m.user_id=a.user_id and m.active
 where i.club=public.cruza_requested_club() and i.kind='match'
 and (a.role='director' or (a.role='pole' and i.category=any(a.categories)))
 and (coach is null or i.owner_id=coach) and (group_name is null or i.category=group_name)
 and i.starts >= (period_from::timestamp at time zone 'Europe/Paris')
 and i.starts < ((period_to+1)::timestamp at time zone 'Europe/Paris')
$$;
revoke all on function public.cruza_invite_stats from public,anon;
grant execute on function public.cruza_invite_stats to authenticated;
commit;
