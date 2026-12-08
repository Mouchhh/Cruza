-- Cruza - Multi-clubs uniquement. Vérifie 010-acceptation-cgu.sql, puis ANNULE tout (rien ne reste en base).
-- Trois cas : inscription avec la case, sans la case, compte préautorisé à la main.
begin;
do $$
begin
 if to_regclass('public.club_terms_acceptances') is null then
  raise exception 'Lancez d''abord 010-acceptation-cgu.sql.';
 end if;
end;
$$;

select set_config('cruza.u_avec', gen_random_uuid()::text, true),
       set_config('cruza.u_sans', gen_random_uuid()::text, true),
       set_config('cruza.u_pre', gen_random_uuid()::text, true),
       set_config('cruza.club', gen_random_uuid()::text, true);

-- 1. Inscription AVEC la case ; 2. inscription SANS la case ; 3. compte créé à la main (aucune méta-donnée).
insert into auth.users(id, email, raw_user_meta_data) values
 (current_setting('cruza.u_avec')::uuid, current_setting('cruza.u_avec') || '@cruza-test.invalid',
  '{"terms_accepted":"true","terms_version":"v0.1-bêta"}'::jsonb),
 (current_setting('cruza.u_sans')::uuid, current_setting('cruza.u_sans') || '@cruza-test.invalid', '{}'::jsonb);
insert into auth.users(id, email)
 values (current_setting('cruza.u_pre')::uuid, current_setting('cruza.u_pre') || '@cruza-test.invalid');
insert into public.cruza_clubs(id, slug, name)
 values (current_setting('cruza.club')::uuid, 'test-cgu-' || current_setting('cruza.club'), 'Club fictif CGU');
insert into public.cruza_memberships(club_id, user_id, role, display_name)
 values (current_setting('cruza.club')::uuid, current_setting('cruza.u_pre')::uuid, 'educateur', 'Préautorisé');

do $$
begin
 if not exists (select 1 from public.club_terms_acceptances
                where user_id = current_setting('cruza.u_avec')::uuid and version = 'v0.1-bêta') then
  raise exception 'Cas 1 : la preuve manque alors que la case était cochée.';
 end if;
 if exists (select 1 from public.club_terms_acceptances
            where user_id in (current_setting('cruza.u_sans')::uuid, current_setting('cruza.u_pre')::uuid)) then
  raise exception 'Cas 2/3 : une preuve existe alors que la case n''a pas été cochée.';
 end if;
 if not exists (select 1 from public.club_terms_pending where display_name = 'Préautorisé') then
  raise exception 'Cas 3 : le compte préautorisé devrait apparaître « à accepter ».';
 end if;
end;
$$;

-- Le compte préautorisé se connecte : il garde son accès, puis accepte.
set local role authenticated;
select set_config('request.jwt.claims',
 jsonb_build_object('sub', current_setting('cruza.u_pre'), 'role', 'authenticated')::text, true);
do $$
begin
 if public.cruza_role(current_setting('cruza.club')::uuid) is null then
  raise exception 'Cas 3 : le compte préautorisé a perdu son accès au club.';
 end if;
 if public.club_terms_accepted('v0.1-bêta') then
  raise exception 'Cas 3 : le compte ne devrait pas être marqué accepté.';
 end if;
 perform public.club_accept_terms('v0.1-bêta');
 perform public.club_accept_terms('v0.1-bêta');
 if not public.club_terms_accepted('v0.1-bêta')
    or (select count(*) from public.club_terms_acceptances) <> 1 then
  raise exception 'Cas 3 : l''acceptation n''est pas enregistrée une seule fois.';
 end if;
end;
$$;

-- Un compte ne voit jamais la preuve d'un autre.
select set_config('request.jwt.claims',
 jsonb_build_object('sub', current_setting('cruza.u_sans'), 'role', 'authenticated')::text, true);
do $$
begin
 if exists (select 1 from public.club_terms_acceptances) then
  raise exception 'Une preuve d''un autre compte est visible.';
 end if;
end;
$$;
reset role;

select 'OK : CGU vérifiées (avec case, sans case, compte préautorisé). Tout est annulé.' as resultat;
rollback;
