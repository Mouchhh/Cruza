begin;

create table if not exists public.cruza_beta_requests (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check (length(email) between 3 and 254 and email=lower(btrim(email))),
 first_name text not null check (length(first_name) between 1 and 70),
 club text not null check (length(club) between 1 and 100),
 role text not null check (role in ('educateur','responsable')),
 requested_at timestamptz not null default now()
);
alter table public.cruza_beta_requests enable row level security;
revoke all on public.cruza_beta_requests from public,anon,authenticated;

create or replace function public.cruza_request_beta(
 p_email text, p_first_name text, p_club text, p_role text
) returns void language plpgsql security definer set search_path=''
as $$
declare
 address text := lower(btrim(p_email));
 given text := btrim(p_first_name);
 organisation text := btrim(p_club);
begin
 if length(address) not between 3 and 254 or address is null
   or address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
   or given is null or length(given) not between 1 and 70
   or organisation is null or length(organisation) not between 1 and 100
   or p_role is null or p_role not in ('educateur','responsable') then
  raise exception 'Demande de bêta invalide' using errcode='22023';
 end if;
 insert into public.cruza_beta_requests(email,first_name,club,role)
 values (address,given,organisation,p_role)
 on conflict (email) do nothing;
end;
$$;
revoke all on function public.cruza_request_beta(text,text,text,text) from public,anon,authenticated;
grant execute on function public.cruza_request_beta(text,text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
