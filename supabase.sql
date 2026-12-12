-- SBIRULAPP: account, case condivise e sincronizzazione.
-- Incolla tutto nel SQL Editor di Supabase e premi "Run". Si può rieseguire senza danni.
--
-- Come funziona:
--  - ognuno ha un account (username + email + password, gestiti da Supabase Auth);
--  - una "casa" raccoglie i dati di una famiglia; chi ha il link di invito ci entra;
--  - ogni casa vede solo i suoi dati: le tabelle sono chiuse a internet e le app
--    passano solo dalle funzioni qui sotto, che controllano chi sei;
--  - in più i dati viaggiano cifrati con la chiave della casa.

-- ---------- Account ----------
create table if not exists public.accounts (
  user_id    uuid primary key references auth.users on delete cascade,
  username   text not null unique,
  email      text not null,
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;

create or replace function public.sbirulapp_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.accounts (user_id, username, email)
  values (new.id,
          lower(coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1) || '-' || substr(new.id::text, 1, 4))),
          new.email);
  return new;
end;
$$;
drop trigger if exists sbirulapp_on_signup on auth.users;
create trigger sbirulapp_on_signup after insert on auth.users
  for each row execute function public.sbirulapp_new_user();

create or replace function public.sbirulapp_username_free(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.accounts where username = lower(trim(p_username)));
$$;

-- Per entrare con lo username: restituisce l'email collegata.
create or replace function public.sbirulapp_email_for(p_username text)
returns text language sql stable security definer set search_path = public as $$
  select email from public.accounts where username = lower(trim(p_username));
$$;

-- ---------- Case ----------
create table if not exists public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default 'Casa',
  secret     text not null,                -- chiave di cifratura, la vedono solo i membri
  invite     text not null unique,         -- codice del link di invito
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.members (
  household  uuid not null references public.households on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (household, user_id)
);
alter table public.households enable row level security;
alter table public.members enable row level security;
revoke all on public.households from anon, authenticated;
revoke all on public.members from anon, authenticated;

create or replace function public.sbirulapp_is_member(p_house text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.members m where m.household::text = p_house and m.user_id = auth.uid());
$$;

create or replace function public.sbirulapp_my_houses()
returns table (id uuid, name text, secret text, invite text)
language sql stable security definer set search_path = public as $$
  select h.id, h.name, h.secret, h.invite
  from public.households h join public.members m on m.household = h.id
  where m.user_id = auth.uid()
  order by m.joined_at;
$$;

create or replace function public.sbirulapp_create_house(p_name text, p_secret text, p_invite text)
returns table (id uuid, name text, secret text, invite text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare h public.households;
begin
  if auth.uid() is null then raise exception 'serve l''accesso'; end if;
  if length(p_secret) < 20 or length(p_invite) < 10 then raise exception 'codici troppo corti'; end if;
  if (select count(*) from public.households where created_by = auth.uid()) >= 5 then raise exception 'troppe case'; end if;
  insert into public.households (name, secret, invite, created_by)
  values (coalesce(nullif(trim(p_name), ''), 'Casa'), p_secret, upper(p_invite), auth.uid())
  returning * into h;
  insert into public.members (household, user_id) values (h.id, auth.uid());
  return query select h.id, h.name, h.secret, h.invite;
end;
$$;

create or replace function public.sbirulapp_invite_info(p_invite text)
returns text language sql stable security definer set search_path = public as $$
  select name from public.households where invite = upper(trim(p_invite)) and auth.uid() is not null;
$$;

create or replace function public.sbirulapp_join(p_invite text)
returns table (id uuid, name text, secret text, invite text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare h public.households;
begin
  if auth.uid() is null then raise exception 'serve l''accesso'; end if;
  select * into h from public.households where invite = upper(trim(p_invite));
  if h.id is null then raise exception 'invito non valido'; end if;
  insert into public.members (household, user_id) values (h.id, auth.uid()) on conflict do nothing;
  return query select h.id, h.name, h.secret, h.invite;
end;
$$;

create or replace function public.sbirulapp_members(p_house text)
returns table (username text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.username, m.joined_at
  from public.members m join public.accounts a on a.user_id = m.user_id
  where m.household::text = p_house and public.sbirulapp_is_member(p_house)
  order by m.joined_at;
$$;

-- Nuovo link di invito: quello vecchio smette di funzionare.
create or replace function public.sbirulapp_new_invite(p_house text, p_invite text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.sbirulapp_is_member(p_house) then raise exception 'non sei in questa casa'; end if;
  if length(p_invite) < 10 then raise exception 'codice troppo corto'; end if;
  update public.households set invite = upper(p_invite) where id::text = p_house;
  return upper(p_invite);
end;
$$;

-- Esci dalla casa. L'ultimo che esce la cancella con tutti i dati.
create or replace function public.sbirulapp_leave(p_house text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.members where household::text = p_house and user_id = auth.uid();
  if to_regclass('public.alexa_tokens') is not null then
    execute 'delete from public.alexa_tokens where household::text = $1 and user_id = $2' using p_house, auth.uid();
  end if;
  if not exists (select 1 from public.members where household::text = p_house) then
    delete from public.records where household = p_house;
    delete from public.households where id::text = p_house;  -- con la casa spariscono anche i dati per Alexa
  end if;
end;
$$;

-- ---------- Dati ----------
create table if not exists public.records (
  household  text        not null,          -- id della casa
  store      text        not null,          -- items, products, events, messages...
  id         text        not null,          -- impronta dell'id della voce
  data       jsonb,                         -- voce cifrata (testo base64)
  client_ts  text        not null,          -- quando è stata modificata sul telefono (ISO)
  server_ts  timestamptz not null default now(),
  primary key (household, store, id)
);
create index if not exists records_pull on public.records (household, server_ts);
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;

drop function if exists public.sbirulapp_pull(text, timestamptz);
create function public.sbirulapp_pull(p_household text, p_since timestamptz)
returns table (store text, id text, data jsonb, client_ts text, server_ts timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sbirulapp_is_member(p_household) then raise exception 'non sei in questa casa'; end if;
  return query
    select r.store, r.id, r.data, r.client_ts, r.server_ts
    from public.records r
    where r.household = p_household
      and r.server_ts > coalesce(p_since, 'epoch'::timestamptz)
    order by r.server_ts
    limit 2000;
end;
$$;

-- Vince la modifica più recente. Il lucchetto mette in fila gli invii della stessa casa.
create or replace function public.sbirulapp_push(p_household text, p_rows jsonb)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; r jsonb;
begin
  if not public.sbirulapp_is_member(p_household) then raise exception 'non sei in questa casa'; end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'troppe righe in un invio'; end if;
  perform pg_advisory_xact_lock(hashtext(p_household));
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.records as t (household, store, id, data, client_ts, server_ts)
    values (p_household, r->>'store', r->>'id', r->'data', r->>'client_ts', clock_timestamp())
    on conflict (household, store, id) do update
      set data = excluded.data, client_ts = excluded.client_ts, server_ts = clock_timestamp()
      where t.client_ts <= excluded.client_ts;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- Permessi ----------
do $$
declare f text;
begin
  foreach f in array array[
    'sbirulapp_username_free(text)', 'sbirulapp_email_for(text)', 'sbirulapp_is_member(text)',
    'sbirulapp_my_houses()', 'sbirulapp_create_house(text, text, text)', 'sbirulapp_invite_info(text)',
    'sbirulapp_join(text)', 'sbirulapp_members(text)', 'sbirulapp_new_invite(text, text)',
    'sbirulapp_leave(text)', 'sbirulapp_pull(text, timestamptz)', 'sbirulapp_push(text, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.sbirulapp_username_free(text) to anon;
grant execute on function public.sbirulapp_email_for(text) to anon;
revoke all on function public.sbirulapp_new_user() from public, anon, authenticated;

-- ---------- Alexa ----------
-- Alexa non riceve la chiave della casa. Quando in una casa si accende "Alexa", il telefono prepara
-- una copia a parte con solo le sezioni scelte (calendario, faccende, pasti, dispensa, promemoria,
-- scadenze delle bollette senza importi, saldo spese) e la manda qui. La skill la legge con un
-- gettone personale che si ottiene collegando l'account dall'app Alexa (funzione "alexa").
create table if not exists public.alexa_snapshots (
  household  uuid primary key references public.households on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null
);
create table if not exists public.alexa_codes (
  code_hash    text primary key,             -- impronta del codice usa e getta
  household    uuid not null references public.households on delete cascade,
  user_id      uuid not null references auth.users on delete cascade,
  redirect_uri text not null,
  expires_at   timestamptz not null
);
create table if not exists public.alexa_tokens (
  token_hash text primary key,               -- impronta del gettone (il gettone vero lo ha solo Alexa)
  kind       text not null check (kind in ('access', 'refresh')),
  household  uuid not null references public.households on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.alexa_snapshots enable row level security;
alter table public.alexa_codes enable row level security;
alter table public.alexa_tokens enable row level security;
revoke all on public.alexa_snapshots from anon, authenticated;
revoke all on public.alexa_codes from anon, authenticated;
revoke all on public.alexa_tokens from anon, authenticated;

create or replace function public.sbirulapp_alexa_put(p_house text, p_data jsonb)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz := now();
begin
  if not public.sbirulapp_is_member(p_house) then raise exception 'non sei in questa casa'; end if;
  if length(p_data::text) > 300000 then raise exception 'dati per Alexa troppo grandi'; end if;
  insert into public.alexa_snapshots (household, data, updated_at, updated_by)
  values (p_house::uuid, p_data, t, auth.uid())
  on conflict (household) do update set data = excluded.data, updated_at = t, updated_by = auth.uid();
  return t;
end;
$$;

-- Spegne Alexa per la casa: cancella la copia e scollega tutti i dispositivi Alexa.
create or replace function public.sbirulapp_alexa_off(p_house text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sbirulapp_is_member(p_house) then raise exception 'non sei in questa casa'; end if;
  delete from public.alexa_snapshots where household::text = p_house;
  delete from public.alexa_tokens where household::text = p_house;
  delete from public.alexa_codes where household::text = p_house;
end;
$$;

-- Primo passo del collegamento dall'app Alexa: il telefono manda l'impronta di un codice usa e getta.
create or replace function public.sbirulapp_alexa_code(p_house text, p_code_hash text, p_redirect text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sbirulapp_is_member(p_house) then raise exception 'non sei in questa casa'; end if;
  if length(p_code_hash) <> 64 then raise exception 'codice non valido'; end if;
  if p_redirect !~ '^https://(layla\.amazon\.com|pitangui\.amazon\.com|alexa\.amazon\.co\.jp)/' then raise exception 'indirizzo di Alexa non valido'; end if;
  delete from public.alexa_codes where expires_at < now();
  insert into public.alexa_codes (code_hash, household, user_id, redirect_uri, expires_at)
  values (p_code_hash, p_house::uuid, auth.uid(), p_redirect, now() + interval '10 minutes');
end;
$$;

create or replace function public.sbirulapp_alexa_status(p_house text)
returns table (updated_at timestamptz, devices integer)
language sql stable security definer set search_path = public as $$
  select (select s.updated_at from public.alexa_snapshots s where s.household::text = p_house),
         (select count(*)::integer from public.alexa_tokens t where t.household::text = p_house and t.kind = 'refresh')
  where public.sbirulapp_is_member(p_house);
$$;

-- La funzione "alexa" (server) legge queste tabelle con la chiave di servizio.
grant select on public.members to service_role;
grant select, insert, update, delete on public.alexa_snapshots, public.alexa_codes, public.alexa_tokens to service_role;

do $$
declare f text;
begin
  foreach f in array array[
    'sbirulapp_alexa_put(text, jsonb)', 'sbirulapp_alexa_off(text)',
    'sbirulapp_alexa_code(text, text, text)', 'sbirulapp_alexa_status(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
