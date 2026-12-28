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
