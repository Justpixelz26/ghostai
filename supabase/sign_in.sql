-- Applied to the owner's existing Supabase project. Replace <SHA256> with: printf %s "$GHOST_DB_SECRET" | sha256sum
create schema if not exists ghostai;
revoke all on schema ghostai from public, anon, authenticated;
create table ghostai.sign_in_nonces (
  nonce text primary key check (nonce ~ '^[0-9a-f]{32}$'),
  address text not null check (length(address) between 32 and 44),
  message text not null check (length(message) < 1000),
  ip_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create index on ghostai.sign_in_nonces (expires_at);
create index on ghostai.sign_in_nonces (ip_hash, created_at);
alter table ghostai.sign_in_nonces enable row level security;
revoke all on ghostai.sign_in_nonces from public, anon, authenticated;

create or replace function public.ghostai_issue_nonce(p_secret text, p_nonce text, p_address text, p_message text, p_ip text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  delete from ghostai.sign_in_nonces where expires_at < now();
  if (select count(*) from ghostai.sign_in_nonces where ip_hash = p_ip and created_at > now() - interval '5 minutes') >= 20 then return false; end if;
  insert into ghostai.sign_in_nonces(nonce,address,message,ip_hash) values (p_nonce,p_address,p_message,p_ip);
  return true;
end $$;

create or replace function public.ghostai_use_nonce(p_secret text, p_nonce text, p_address text)
returns text language plpgsql security definer set search_path = '' as $$
declare m text;
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  delete from ghostai.sign_in_nonces where nonce = p_nonce and address = p_address and expires_at > now() returning message into m;
  return m;
end $$;
revoke all on function public.ghostai_issue_nonce(text,text,text,text,text) from public;
revoke all on function public.ghostai_use_nonce(text,text,text) from public;
grant execute on function public.ghostai_issue_nonce(text,text,text,text,text) to anon;
grant execute on function public.ghostai_use_nonce(text,text,text) to anon;

-- Shared private AI: who agreed to the terms, how many messages each wallet sent today, and what the month has cost at most.
create table ghostai.near_terms (address text not null, version text not null, agreed_at timestamptz not null default now(), primary key (address, version));
create table ghostai.near_use (who text not null, day date not null, n int not null default 0, primary key (who, day));
create table ghostai.near_spend (month date primary key, micro_usd bigint not null default 0);
alter table ghostai.near_terms enable row level security;
alter table ghostai.near_use enable row level security;
alter table ghostai.near_spend enable row level security;
revoke all on ghostai.near_terms, ghostai.near_use, ghostai.near_spend from public, anon, authenticated;

create or replace function public.ghostai_near(p_secret text, p_act text, p_address text, p_ip text, p_terms text, p_cost bigint, p_day int, p_cap bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'utc')::date; m date := date_trunc('month', now() at time zone 'utc')::date; used int; ip_used int; spent bigint; agreed boolean;
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  if p_act = 'accept' then insert into ghostai.near_terms(address,version) values (p_address,p_terms) on conflict do nothing; end if;
  if p_act = 'take' then perform pg_advisory_xact_lock(7301984); end if;
  select exists(select 1 from ghostai.near_terms where address = p_address and version = p_terms) into agreed;
  select coalesce((select n from ghostai.near_use where who = p_address and day = d), 0) into used;
  select coalesce((select n from ghostai.near_use where who = 'ip:' || p_ip and day = d), 0) into ip_used;
  select coalesce((select micro_usd from ghostai.near_spend where month = m), 0) into spent;
  if p_act = 'take' then
    if p_cost is null or p_cost <= 0 then raise exception 'bad cost'; end if;
    if not agreed then return jsonb_build_object('ok', false, 'why', 'terms'); end if;
    if used >= p_day or ip_used >= p_day * 3 then return jsonb_build_object('ok', false, 'why', 'day'); end if;
    if spent + p_cost > p_cap then return jsonb_build_object('ok', false, 'why', 'month'); end if;
    delete from ghostai.near_use where day < d - 2;
    insert into ghostai.near_use as t values (p_address, d, 1), ('ip:' || p_ip, d, 1) on conflict (who, day) do update set n = t.n + 1;
    insert into ghostai.near_spend as t values (m, p_cost) on conflict (month) do update set micro_usd = t.micro_usd + excluded.micro_usd;
    used := used + 1; spent := spent + p_cost;
  end if;
  return jsonb_build_object('ok', true, 'agreed', agreed, 'used', used, 'open', spent < p_cap);
end $$;
revoke all on function public.ghostai_near(text,text,text,text,text,bigint,int,bigint) from public;
grant execute on function public.ghostai_near(text,text,text,text,text,bigint,int,bigint) to anon;
