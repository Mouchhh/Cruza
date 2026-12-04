begin;

-- Read only the coach's profile portrait. Personal photo libraries and other
-- profile fields remain covered by the owner-only records policy.
create or replace function public.cruza_manager_portraits(p_educators uuid[]) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
 target uuid := public.cruza_requested_club();
 access jsonb := public.club_management_access_info();
begin
 if access->>'allowed' is distinct from 'true'
    or access->>'role' not in ('director','pole')
    or public.cruza_role(target) is null then
  raise exception 'Accès Responsable non autorisé' using errcode = '42501';
 end if;
 if p_educators is null or cardinality(p_educators)>24 then
  raise exception 'Liste des éducateurs invalide' using errcode = '22023';
 end if;

 return coalesce((
  select jsonb_object_agg(p.owner_id::text,p.payload->>'photo')
  from public.coach_private_records p
  join public.cruza_active_educators() m on m.user_id=p.owner_id and m.active
  where p.club_id=target and p.owner_id=any(p_educators)
   and p.kind='settings' and p.record_key='profile' and not p.deleted
   and length(p.payload->>'photo')<=120000
   and p.payload->>'photo' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'
   and (access->>'role'='director' or exists (
    select 1 from public.cruza_documents d
    where d.club_id=target and d.owner_id=p.owner_id and d.source_id is not null and d.shared
     and public.club_management_can_read(
      case d.kind when 'seance' then 'training' when 'bilan' then 'report' else d.kind end,
      d.payload
     )
   ))
 ),'{}'::jsonb);
end;
$$;

revoke all on function public.cruza_manager_portraits(uuid[]) from public,anon,authenticated;
grant execute on function public.cruza_manager_portraits(uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
