-- Données propres à l’espace Responsable. Aucun changement dans les documents des éducateurs.
begin;
create table public.cruza_manager_records (
 id uuid primary key default gen_random_uuid(),
 club_id uuid not null references public.cruza_clubs(id),
 kind text not null check (kind in ('project','training','animation','review','profile')),
 coach uuid,
 revision integer not null default 1,
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=60000),
 updated_at timestamptz not null default now(),
 foreign key (club_id,coach) references public.cruza_memberships(club_id,user_id),
 check ((kind in ('review','profile'))=(coach is not null))
);
create unique index cruza_single_project on public.cruza_manager_records(club_id) where kind='project';
create unique index cruza_single_profile on public.cruza_manager_records(club_id,coach) where kind='profile';
create index cruza_manager_by_club on public.cruza_manager_records(club_id,kind);
alter table public.cruza_manager_records enable row level security;
revoke all on public.cruza_manager_records from public, anon, authenticated;

-- Un membre actif peut consulter le projet via un lien interne. Les fiches et
-- entretiens ne sont jamais renvoyés par cette fonction.
create function public.cruza_manager_project() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare target uuid:=public.cruza_requested_club();
begin
 if not exists (select 1 from public.cruza_memberships m join public.cruza_clubs c on c.id=m.club_id
   where m.club_id=target and m.user_id=auth.uid() and m.active and c.active)
 then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(to_jsonb(r)-'club_id' order by updated_at desc)
   from public.cruza_manager_records r where club_id=target and kind in ('project','training','animation')),'[]');
end $$;

create function public.cruza_manager_staff(p_coach uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if (public.club_management_access_info()->>'role') is distinct from 'director'
 then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(to_jsonb(r)-'club_id' order by updated_at desc)
   from public.cruza_manager_records r where club_id=public.cruza_requested_club()
   and coach=p_coach and kind in ('review','profile')),'[]');
end $$;

create function public.cruza_manager_save(p_id uuid,p_revision integer,p_kind text,p_coach uuid,p_payload jsonb,p_remove boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid:=public.cruza_requested_club(); result uuid;
begin
 if (public.club_management_access_info()->>'role') is distinct from 'director'
 then raise insufficient_privilege; end if;
 if p_id is null and not p_remove then
   insert into public.cruza_manager_records(club_id,kind,coach,payload)
    values (target,p_kind,p_coach,p_payload) returning id into result;
 elsif p_remove then
   delete from public.cruza_manager_records where club_id=target and id=p_id and kind=p_kind
     and coach is not distinct from p_coach and revision=p_revision returning id into result;
 else
   update public.cruza_manager_records set payload=p_payload,updated_at=now(),revision=revision+1
     where club_id=target and id=p_id and kind=p_kind and coach is not distinct from p_coach
     and revision=p_revision returning id into result;
 end if;
 if result is null then raise serialization_failure; end if;
 return result;
exception when unique_violation then raise serialization_failure;
end $$;

create function public.cruza_manager_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if (public.club_management_access_info()->>'role') is distinct from 'director'
 then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(to_jsonb(s)) from (
   select coalesce(m.display_name,u.email) as name,r.status,r.decided_at
   from public.cruza_affiliation_requests r join auth.users u on u.id=r.user_id
   left join public.cruza_memberships m using(club_id,user_id)
   where r.club_id=public.cruza_requested_club() and r.status in ('approved','refused')
   order by r.decided_at desc limit 100) s),'[]');
end $$;

-- Only shared training times, never personal appointments or private drafts.
create function public.cruza_manager_schedule() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if (public.club_management_access_info()->>'allowed') is distinct from 'true'
 then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'coach',d.owner_id,'title',d.title,
    'date',d.payload->>'date','time',d.payload->>'time','duration',d.payload->>'duration',
    'category',public.club_management_category(d.kind,d.payload)))
    from public.club_documents d where d.kind='training' and public.club_management_can_read(d.kind,d.payload)
    and (d.payload->>'date') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and coalesce(d.payload->>'libraryOnly','false')<>'true'),'[]');
end $$;
revoke all on function public.cruza_manager_project(),public.cruza_manager_staff(uuid),public.cruza_manager_history(),
 public.cruza_manager_schedule(),public.cruza_manager_save(uuid,integer,text,uuid,jsonb,boolean) from public,anon;
grant execute on function public.cruza_manager_project(),public.cruza_manager_staff(uuid),public.cruza_manager_history(),
 public.cruza_manager_schedule(),public.cruza_manager_save(uuid,integer,text,uuid,jsonb,boolean) to authenticated;
commit;
