begin;
create table public.cruza_invites(
 club uuid not null, owner_id uuid not null default auth.uid(),
 category text not null check(length(category) between 1 and 100),
 team_label text not null check(length(team_label) between 1 and 150),
 player_label text not null check(length(player_label) between 1 and 100),
 answered_at timestamptz,
 team text not null, fixture text not null, player text not null,
 kind text not null check(kind in ('match','training')),
 title text not null check(length(title) between 1 and 150),
 starts timestamptz not null, meeting timestamptz not null check(meeting<=starts),
 place text not null check(length(place) between 1 and 180),
 digest text unique not null check(digest ~ '^[0-9a-f]{64}$'),
 answer text check(answer in ('yes','no','maybe')),
 respondent text check(respondent in ('parent','player')),
 travel text check(travel in ('own','ride','drive')),
 seats int not null default 0 check(seats between 0 and 20),
 primary key(club,owner_id,team,fixture,player),
 foreign key(club,owner_id) references public.cruza_memberships(club_id,user_id) on delete cascade
);
alter table public.cruza_invites enable row level security;
revoke all on public.cruza_invites from public,anon,authenticated;
grant select,insert,delete on public.cruza_invites to authenticated;
grant update(title,starts,meeting,place,digest) on public.cruza_invites to authenticated;
create policy coach_invites on public.cruza_invites for all to authenticated
 using(owner_id=auth.uid() and public.cruza_role(club) is not null)
 with check(owner_id=auth.uid() and public.cruza_role(club) is not null);
-- A random 256-bit bearer capability grants access to one event for one recipient.
create function public.cruza_invite(token text, reply text default null, actor text default null,
 transport text default null, capacity int default 0, expected timestamptz default null, expected_place text default null, expected_start timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.cruza_invites;
begin
 if token is null or token !~ '^[0-9a-f]{64}$' then return null; end if;
 select i.* into r from public.cruza_invites i
 join public.cruza_memberships m on m.club_id=i.club and m.user_id=i.owner_id and m.active
 join public.cruza_clubs c on c.id=i.club and c.active
 where i.digest=encode(sha256(convert_to(token,'UTF8')),'hex') and i.starts>now()-interval '4 hours' for update of i;
 if not found then return null; end if;
 if reply is not null then
  if actor is null or expected is distinct from r.meeting or expected_start is distinct from r.starts or expected_place is distinct from r.place
   or (reply='yes' and r.kind='match' and transport is null)
   or (transport='drive' and capacity<1) then raise exception 'Recharger la convocation'; end if;
  if reply<>'yes' or r.kind='training' then transport=null; end if;
  update public.cruza_invites set answered_at=now(),answer=reply,respondent=actor,travel=transport,
   seats=case when transport='drive' then capacity else 0 end where digest=r.digest returning * into r;
 end if;
 return to_jsonb(r)-array['digest','club','owner_id','fixture','team','player','player_label'];
end $$;
revoke all on function public.cruza_invite from public;
grant execute on function public.cruza_invite to anon,authenticated;
create index cruza_invites_agenda on public.cruza_invites(club,team,starts desc);
create function public.cruza_invites_reset() returns trigger language plpgsql set search_path='' as $$
begin
 if (old.starts,old.meeting,old.place,old.title) is distinct from (new.starts,new.meeting,new.place,new.title) then
  new.answer=null; new.travel=null; new.seats=0; new.respondent=null; new.answered_at=null;
 end if;
 return new;
end $$;
create trigger reset_invitation before update on public.cruza_invites
 for each row execute function public.cruza_invites_reset();
create view public.cruza_convocations_detail with (security_invoker=true) as
 select c.name club,i.category categorie,i.team_label equipe,m.display_name educateur,
 i.starts at time zone 'Europe/Paris' debut,i.kind type_evenement,i.title evenement,
 i.meeting at time zone 'Europe/Paris' rendez_vous,i.place lieu,
 i.player_label joueur,case i.answer when 'yes' then 'Présent' when 'no' then 'Absent'
 when 'maybe' then 'À confirmer' else 'En attente' end reponse,
 i.respondent profil,i.travel transport,i.seats places,i.answered_at at time zone 'Europe/Paris' repondu_le,
 i.club club_id,i.owner_id educateur_id,i.team equipe_id,i.fixture evenement_id,i.player joueur_id
 from public.cruza_invites i join public.cruza_clubs c on c.id=i.club
 join public.cruza_memberships m on m.club_id=i.club and m.user_id=i.owner_id;
create view public.cruza_convocations_synthese with (security_invoker=true) as
 select club,categorie,equipe,educateur,debut,evenement,type_evenement,rendez_vous,lieu,count(*) convoques,
 count(*) filter(where reponse='Présent') presents,count(*) filter(where reponse='Absent') absents,
 count(*) filter(where reponse='En attente') en_attente,count(*) filter(where reponse='À confirmer') a_confirmer,
 sum(places) places_proposees,count(*) filter(where transport='ride') places_demandees,
 club_id,equipe_id,educateur_id,evenement_id
 from public.cruza_convocations_detail
 group by club,categorie,equipe,educateur,debut,evenement,type_evenement,rendez_vous,lieu,club_id,equipe_id,educateur_id,evenement_id
 order by debut desc;
revoke all on public.cruza_convocations_detail,public.cruza_convocations_synthese from public,anon,authenticated;
comment on table public.cruza_invites is 'Une ligne par joueur et événement. Pour consulter, utiliser cruza_convocations_synthese puis cruza_convocations_detail.';
-- Index réservé au tableau de bord Supabase. Aucun droit applicatif supplémentaire.
create view public.cruza_multiclub_annuaire with (security_invoker=true) as
 select c.name club,case m.role when 'responsable' then 'Responsable' else 'Éducateur' end branche,
 null::text categorie,null::text equipe,m.display_name nom,
 case when m.active and c.active then 'Compte actif' else 'Compte inactif' end statut,
 c.id club_id,m.user_id::text reference,null::uuid educateur_id,null::text equipe_id
 from public.cruza_memberships m join public.cruza_clubs c on c.id=m.club_id
 union all
 select distinct club,'Joueur / Parent',categorie,equipe,joueur,'Convoqué par lien',club_id,joueur_id,educateur_id,equipe_id
 from public.cruza_convocations_detail
 order by club,branche,categorie,equipe,nom;
revoke all on public.cruza_multiclub_annuaire from public,anon,authenticated;
comment on view public.cruza_multiclub_annuaire is 'Filtrer par club puis branche, catégorie et équipe. Un lien de convocation ne crée pas de compte.';
commit;
