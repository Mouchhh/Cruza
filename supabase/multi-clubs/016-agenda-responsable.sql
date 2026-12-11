begin;
create table if not exists public.cruza_agenda_publishers (
 club_id uuid not null,
 user_id uuid not null,
 primary key (club_id,user_id),
 foreign key (club_id,user_id) references public.cruza_memberships(club_id,user_id) on delete cascade
);
create table if not exists public.cruza_agenda_notices (
 id uuid primary key default gen_random_uuid(),
 club_id uuid not null references public.cruza_clubs(id) on delete cascade,
 author_id uuid not null references auth.users(id),
 recipients uuid[] not null,
 kind text not null check (kind in ('match','meeting')),
 fields jsonb not null,
 revision integer not null default 1,
 updated_at timestamptz not null default now()
);
create index if not exists cruza_agenda_notices_club on public.cruza_agenda_notices(club_id);
alter table public.cruza_agenda_publishers enable row level security;
alter table public.cruza_agenda_notices enable row level security;
revoke all on public.cruza_agenda_publishers,public.cruza_agenda_notices from public,anon,authenticated;

create or replace function public.cruza_agenda_can_publish() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cruza_agenda_publishers p
  join public.cruza_memberships m using(club_id,user_id)
  where p.club_id=public.cruza_requested_club() and p.user_id=auth.uid() and m.active)
$$;

create or replace function public.cruza_agenda_coordination() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare target uuid:=public.cruza_requested_club();
begin
 if not public.cruza_agenda_can_publish() then raise insufficient_privilege; end if;
 return jsonb_build_object(
  'educators',coalesce((select jsonb_agg(jsonb_build_object('id',user_id,'name',display_name) order by display_name)
    from public.cruza_memberships where club_id=target and active),'[]'::jsonb),
  'entries',coalesce((select jsonb_agg(to_jsonb(n)-'club_id'-'author_id' order by updated_at desc)
    from public.cruza_agenda_notices n where club_id=target),'[]'::jsonb));
end $$;

create or replace function public.cruza_agenda_inbox() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'fields',n.fields,'author',a.display_name)), '[]'::jsonb)
 from public.cruza_agenda_notices n
 left join public.cruza_memberships a on (a.club_id,a.user_id)=(n.club_id,n.author_id)
 where n.club_id=public.cruza_requested_club() and auth.uid()=any(n.recipients)
 and exists(select 1 from public.cruza_memberships m where m.club_id=n.club_id and m.user_id=auth.uid() and m.active)
$$;

create or replace function public.cruza_agenda_write(p_id uuid,p_revision integer,p_kind text,p_fields jsonb,p_recipients uuid[],p_remove boolean default false) returns uuid
language plpgsql security definer set search_path='' as $$
declare target uuid:=public.cruza_requested_club(); result uuid; k text; v jsonb;
begin
 if not public.cruza_agenda_can_publish() then raise insufficient_privilege; end if;
 if p_remove then
  delete from public.cruza_agenda_notices where id=p_id and club_id=target and revision=p_revision returning id into result;
 else
  if p_kind is null or p_kind not in ('match','meeting') or coalesce(cardinality(p_recipients),0) not between 1 and 200
   or exists(select 1 from unnest(p_recipients) as recipient(id) where not exists(
    select 1 from public.cruza_memberships m where m.club_id=target and m.user_id=recipient.id and m.active))
   or jsonb_typeof(p_fields) is distinct from 'object' then raise invalid_parameter_value; end if;
  for k,v in select key,value from jsonb_each(p_fields) loop
   if k not in ('title','date','time','location','note','side','ours','visitor','cars','buses','fixture')
    or jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 500 then raise invalid_parameter_value; end if;
  end loop;
  if coalesce(btrim(p_fields->>'title'),'')='' or coalesce(btrim(p_fields->>'location'),'')=''
   or coalesce(p_fields->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   or coalesce(p_fields->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
   or (p_kind='match' and coalesce(p_fields->>'side','') not in ('home','away'))
   or coalesce(p_fields->>'cars','') !~ '^[0-9]{0,2}$' or coalesce(p_fields->>'buses','') !~ '^([0-9]|1[0-9]|20)?$'
   then raise invalid_parameter_value; end if;
  perform (p_fields->>'date')::date;
  if p_id is null then
   insert into public.cruza_agenda_notices(club_id,author_id,recipients,kind,fields)
   values(target,auth.uid(),p_recipients,p_kind,p_fields) returning id into result;
  else
   update public.cruza_agenda_notices set recipients=p_recipients,kind=p_kind,fields=p_fields,
    updated_at=clock_timestamp(),revision=revision+1 where id=p_id and club_id=target and revision=p_revision returning id into result;
  end if;
 end if;
 if result is null then raise exception 'Événement modifié ailleurs. Actualisez.' using errcode='40001'; end if;
 return result;
end $$;

revoke all on function public.cruza_agenda_can_publish(), public.cruza_agenda_coordination(), public.cruza_agenda_inbox(),
 public.cruza_agenda_write(uuid,integer,text,jsonb,uuid[],boolean) from public,anon;
grant execute on function public.cruza_agenda_can_publish(), public.cruza_agenda_coordination(), public.cruza_agenda_inbox(),
 public.cruza_agenda_write(uuid,integer,text,jsonb,uuid[],boolean) to authenticated;
commit;
