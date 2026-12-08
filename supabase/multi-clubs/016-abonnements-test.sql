begin;

create table public.cruza_billing (
 club_id uuid primary key references public.cruza_clubs(id),
 checkout_id uuid not null default gen_random_uuid(),
 checkout_until timestamptz not null default now() + interval '1 hour',
 offer text not null check (offer in ('educateur', 'club')),
 cadence text not null check (cadence in ('month', 'year')),
 seats integer not null check (
   (offer = 'educateur' and seats = 1) or (offer = 'club' and seats between 3 and 100)
 ),
 stripe_customer text,
 stripe_subscription text unique,
 status text not null default 'checkout',
 access_until timestamptz,
 observed_at timestamptz not null default '-infinity'
);

alter table public.cruza_billing enable row level security;
revoke all on public.cruza_billing from public, anon, authenticated;
grant select, update on public.cruza_billing to service_role;

create function public.cruza_billing_scope(p_club uuid) returns text
language sql stable security definer set search_path = '' as $$
 select case
  when c.trial_owner_id = auth.uid() then 'educateur'
  when c.trial_owner_id is null and public.cruza_requested_club() = c.id
   and public.club_management_access_info()->>'role' = 'director' then 'club'
 end
 from public.cruza_clubs c
 where c.id = p_club and public.cruza_role(c.id) is not null
$$;

create function public.cruza_billing_checkout(p_club uuid, p_cadence text, p_seats integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 offer_type text := public.cruza_billing_scope(p_club);
 existing public.cruza_billing;
begin
 if offer_type is null then raise insufficient_privilege; end if;
 if offer_type = 'club' and p_seats < (
  select count(*) from public.cruza_memberships where club_id=p_club and active
 ) then
  raise exception 'Le nombre de places est inférieur au nombre de membres actifs' using errcode='22023';
 end if;

 insert into public.cruza_billing (club_id,offer,cadence,seats)
 values (p_club,offer_type,p_cadence,p_seats)
 on conflict (club_id) do nothing;

 select * into existing from public.cruza_billing where club_id=p_club for update;
 if existing.stripe_subscription is not null and existing.status not in ('canceled','incomplete_expired') then
  raise exception 'Abonnement existant : utiliser le portail' using errcode='23505';
 end if;
 if existing.checkout_until <= now() or existing.status in ('canceled','incomplete_expired') then
  update public.cruza_billing set checkout_id=gen_random_uuid(),
   checkout_until=now()+interval '1 hour', cadence=p_cadence, seats=p_seats,
   stripe_subscription=null, status=case when stripe_customer is null then 'checkout' else 'restarting' end
  where club_id=p_club returning * into existing;
 elsif existing.cadence is distinct from p_cadence or existing.seats is distinct from p_seats then
  raise exception 'Un paiement est déjà en cours pour cet espace' using errcode='23505';
 end if;
 return jsonb_build_object('id',existing.checkout_id,'offer',existing.offer,
  'cadence',existing.cadence,'seats',existing.seats,
  'expires',floor(extract(epoch from existing.checkout_until))::bigint);
end
$$;

create function public.cruza_billing_info(p_club uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
   'offer', case when c.trial_owner_id is null then 'club' else 'educateur' end,
   'can_manage', public.cruza_billing_scope(c.id) is not null,
   'status', coalesce(b.status, case when c.trial_owner_id is null then 'existing_club' else 'free' end),
   'paid', coalesce(b.access_until > now(), false),
   'seats', b.seats,
   'has_portal', public.cruza_billing_scope(c.id) is not null and b.stripe_subscription is not null
     and b.status not in ('canceled','incomplete_expired')
 )
 from public.cruza_clubs c left join public.cruza_billing b on b.club_id=c.id
 where c.id=p_club and public.cruza_role(c.id) is not null
$$;

-- Only verified Stripe notifications may update payment information.
create function public.cruza_billing_sync(
 p_club uuid, p_checkout uuid, p_subscription text, p_customer text,
 p_status text, p_paid_until timestamptz, p_observed timestamptz
) returns void language sql security definer set search_path = '' as $$
 update public.cruza_billing
 set stripe_subscription=p_subscription, stripe_customer=p_customer,
     status=p_status, observed_at=p_observed,
     access_until=case
      when p_paid_until is not null then p_paid_until
      when p_status='past_due' and access_until is not null then access_until
      else null end
 where club_id=p_club and checkout_id=p_checkout
   and (stripe_subscription is null or stripe_subscription=p_subscription)
   and observed_at < p_observed
$$;
revoke all on function public.cruza_billing_sync(uuid,uuid,text,text,text,timestamptz,timestamptz)
 from public, anon, authenticated;
grant execute on function public.cruza_billing_sync(uuid,uuid,text,text,text,timestamptz,timestamptz)
 to service_role;

-- Serialize new memberships against the purchased capacity.
create function public.cruza_billing_membership_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
 billing public.cruza_billing;
begin
 if not new.active then return new; end if;
 if tg_op='UPDATE' and old.active and old.club_id=new.club_id and old.user_id=new.user_id then
  return new;
 end if;
 select * into billing from public.cruza_billing
 where club_id=new.club_id and offer='club' and stripe_customer is not null for update;
 if not found then return new; end if;
 if exists (select 1 from public.cruza_memberships
  where club_id=new.club_id and user_id=new.user_id and active) then return new; end if;
 if coalesce(billing.access_until <= now(), true) then
  raise exception 'Abonnement club inactif' using errcode='42501';
 end if;
 if (select count(*) from public.cruza_memberships
     where club_id=new.club_id and active) >= billing.seats then
  raise exception 'Plus de place disponible dans cet abonnement' using errcode='22023';
 end if;
 return new;
end
$$;
create trigger cruza_billing_membership_limit before insert or update on public.cruza_memberships
 for each row execute function public.cruza_billing_membership_limit();

-- Keep existing club data readable and enforce the test plan on document writes.
-- The old club spaces remain on their current terms until an abonnement is attached.
create function public.cruza_billing_document_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
 target uuid := case when tg_op='DELETE' then old.club_id else new.club_id end;
 personal boolean;
 billing public.cruza_billing;
begin
 if auth.uid() is not null then
  select trial_owner_id is not null into personal from public.cruza_clubs where id=target;
  select * into billing from public.cruza_billing where club_id=target;
  if billing.access_until > now() then
   return case when tg_op='DELETE' then old else new end;
  end if;
  if billing.stripe_customer is not null then
   raise exception 'Abonnement inactif : documents conservés en lecture seule' using errcode='42501';
  end if;
  if personal and tg_op='INSERT' then
   perform pg_advisory_xact_lock(hashtextextended(target::text, 16));
   if new.kind <> 'composition' or exists (
    select 1 from public.cruza_documents where club_id=target and kind='composition'
   ) then
    raise exception 'L’espace gratuit comprend une causerie enregistrée' using errcode='42501';
   end if;
  end if;
 end if;
 return case when tg_op='DELETE' then old else new end;
end
$$;
create trigger cruza_billing_document_limit before insert or update or delete on public.cruza_documents
 for each row execute function public.cruza_billing_document_limit();
revoke all on function public.cruza_billing_document_limit() from public, anon, authenticated;

revoke all on function public.cruza_billing_scope(uuid),
 public.cruza_billing_checkout(uuid,text,integer), public.cruza_billing_info(uuid),
 public.cruza_billing_membership_limit() from public, anon, authenticated;
grant execute on function public.cruza_billing_scope(uuid),
 public.cruza_billing_checkout(uuid,text,integer), public.cruza_billing_info(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
