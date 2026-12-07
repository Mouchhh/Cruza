begin;
alter table public.cruza_commercial_leads add column if not exists note text not null default '' check (length(note)<=2000);

create or replace function public.cruza_commercial_trial_sources()
returns table(email text,source text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if not public.cruza_commercial_allowed() then raise insufficient_privilege; end if;
 return query
 select lower(u.email)::text,
  case u.raw_user_meta_data->>'cruza_signup_source'
    when 'instagram' then 'Instagram' when 'tiktok' then 'TikTok'
    when 'facebook' then 'Facebook' when 'youtube' then 'YouTube'
    when 'site-vitrine' then 'Site vitrine' else 'Non attribué' end
 from auth.users u
 where exists(select from public.cruza_clubs c where c.trial_owner_id=u.id and c.active)
 and u.email_confirmed_at is not null;
end;
$$;
revoke all on function public.cruza_commercial_trial_sources() from public,anon,authenticated;
grant execute on function public.cruza_commercial_trial_sources() to authenticated;
notify pgrst,'reload schema';
commit;
