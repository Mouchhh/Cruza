begin;
create or replace view public.cruza_multiclub_annuaire with (security_invoker=true) as
 select c.name club,b.branche,null::text categorie,null::text equipe,m.display_name nom,
 case when m.active and c.active then 'Compte actif' else 'Compte inactif' end statut,
 c.id club_id,m.user_id::text reference,null::uuid educateur_id,null::text equipe_id
 from public.cruza_memberships m join public.cruza_clubs c on c.id=m.club_id
 left join public.club_management_access a on a.user_id=m.user_id and a.club_id=m.club_id
 cross join lateral (
  select 'Éducateur'::text branche where m.role='educateur'
  union all select 'Responsable' where m.role='responsable' or a.role='director'
 ) b
 union all
 select distinct club,'Joueur / Parent',categorie,equipe,joueur,'Convoqué par lien',club_id,joueur_id,educateur_id,equipe_id
 from public.cruza_convocations_detail
 order by club,branche,categorie,equipe,nom;
revoke all on public.cruza_multiclub_annuaire from public,anon,authenticated;
commit;
