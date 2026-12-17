-- Favoris de la Bible de l'éduc : synchronisés avec le compte privé de l'éducateur.
-- Autorise un troisième réglage personnel, record_key 'favorites', à côté de 'profile' et 'club'.
-- Ne touche à aucune donnée. Réexécutable. Fonctionne sur l'ancien et le nouveau schéma de coach_private_records.
-- Le contenu reste privé : mêmes règles de lecture (soi seul) et d'écriture (coach_private_write) qu'avant.
begin;
do $$
declare c record;
begin
 -- Retire l'ancienne règle sur les clés (son nom a été choisi automatiquement par Postgres).
 for c in
  select conname from pg_catalog.pg_constraint
   where conrelid = 'public.coach_private_records'::regclass and contype = 'c'
     and pg_catalog.pg_get_constraintdef(oid) like '%record_key%'
     and pg_catalog.pg_get_constraintdef(oid) like '%profile%'
 loop
  execute format('alter table public.coach_private_records drop constraint %I', c.conname);
 end loop;
end $$;
alter table public.coach_private_records add constraint coach_private_records_key_check
 check ((kind='settings' and record_key in ('profile','club','favorites')) or
        (kind='photo' and record_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'));
commit;

-- Vérification (doit afficher la nouvelle règle avec 'favorites') :
-- select pg_get_constraintdef(oid) from pg_constraint where conname = 'coach_private_records_key_check';
