-- SBIRULAPP: database per la sincronizzazione tra i telefoni di casa.
-- Incolla tutto nel SQL Editor di Supabase e premi "Run". Si può rieseguire senza danni.
--
-- Più case sullo stesso server: ogni casa è separata dal suo codice segreto.
-- Il telefono non manda mai il codice: manda solo la sua impronta (household)
-- e dati già cifrati con una chiave ricavata dal codice. Il server non può leggerli.
-- La tabella non è accessibile da internet: le app passano solo da pull e push.

create table if not exists public.records (
  household  text        not null,          -- impronta del codice casa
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

-- Scarica tutto ciò che è cambiato dopo "since".
create or replace function public.sbirulapp_pull(p_household text, p_since timestamptz)
returns table (store text, id text, data jsonb, client_ts text, server_ts timestamptz)
language sql security definer set search_path = public as $$
  select r.store, r.id, r.data, r.client_ts, r.server_ts
  from public.records r
  where length(p_household) >= 20
    and r.household = p_household
    and r.server_ts > coalesce(p_since, 'epoch'::timestamptz)
  order by r.server_ts
  limit 2000;
$$;

-- Carica le modifiche del telefono. Vince la modifica più recente.
-- Il lucchetto mette in fila gli invii della stessa casa: così chi scarica non salta nulla.
create or replace function public.sbirulapp_push(p_household text, p_rows jsonb)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; r jsonb;
begin
  if length(p_household) < 20 then raise exception 'codice casa troppo corto'; end if;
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

revoke all on function public.sbirulapp_pull(text, timestamptz) from public;
revoke all on function public.sbirulapp_push(text, jsonb) from public;
grant execute on function public.sbirulapp_pull(text, timestamptz) to anon;
grant execute on function public.sbirulapp_push(text, jsonb) to anon;
