-- Wallet watching that continues after the app is closed. Same private schema and server secret as sign_in.sql.
-- Holds only what an alert needs: public addresses, a limit, and the browser's push address. Everything goes 30 days after the app was last opened.
create table ghostai.watches (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  name text not null check (length(name) between 1 and 50),
  endpoint text not null check (length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  addresses text[] not null check (cardinality(addresses) between 1 and 5),
  min_sol numeric not null check (min_sol >= 0),
  seen jsonb not null default '{}',
  fails int not null default 0,
  ip_hash text not null,
  checked_at timestamptz,
  next_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index on ghostai.watches (next_at);
create table ghostai.watch_events (
  watch_id uuid not null references ghostai.watches(id) on delete cascade,
  signature text not null check (length(signature) < 100),
  address text not null check (length(address) between 32 and 44),
  sol numeric not null,
  failed boolean not null default false,
  at timestamptz not null,
  primary key (watch_id, signature, address)
);
create index on ghostai.watch_events (at);
alter table ghostai.watches enable row level security;
alter table ghostai.watch_events enable row level security;
revoke all on ghostai.watches, ghostai.watch_events from public, anon, authenticated;

-- The timer's own secret. It is made here and never leaves the database except in the timer's request.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'ghostai_cron');

create or replace function public.ghostai_watch(p_secret text, p_act text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w ghostai.watches; r jsonb; k text;
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  if p_act in ('due','done') then
    select decrypted_secret into k from vault.decrypted_secrets where name = 'ghostai_cron';
    if k is null or encode(sha256(convert_to(coalesce(p_args->>'cron',''),'UTF8')),'hex') <> encode(sha256(convert_to(k,'UTF8')),'hex') then return jsonb_build_object('ok', false); end if;
  end if;

  if p_act = 'due' then
    delete from ghostai.watches where expires_at < now() or fails > 200;
    delete from ghostai.watch_events where at < now() - interval '7 days';
    with d as (select id from ghostai.watches where next_at <= now() order by next_at limit 20 for update skip locked),
    u as (update ghostai.watches x set next_at = now() + interval '10 minutes' from d where x.id = d.id returning x.*)
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'endpoint',endpoint,'p256dh',p256dh,'auth',auth,'addresses',addresses,'min_sol',min_sol,'seen',seen)), '[]') into r from u;
    return jsonb_build_object('ok', true, 'due', r);
  elsif p_act = 'done' then
    if (p_args->>'gone')::boolean then delete from ghostai.watches where id = (p_args->>'id')::uuid; return '{"ok":true}'; end if;
    -- "seen" is merged, so an address added while a check was running is kept.
    update ghostai.watches set seen = seen || coalesce(p_args->'seen','{}'), fails = case when (p_args->>'good')::boolean then 0 else fails + 1 end,
      checked_at = case when (p_args->>'good')::boolean then now() else checked_at end where id = (p_args->>'id')::uuid;
    if not found then return '{"ok":false}'; end if;
    insert into ghostai.watch_events select (p_args->>'id')::uuid, e->>'signature', e->>'address', (e->>'sol')::numeric, (e->>'failed')::boolean, to_timestamp((e->>'at')::numeric)
      from jsonb_array_elements(coalesce(p_args->'events','[]')) e on conflict do nothing;
    return '{"ok":true}';
  elsif p_act = 'add' then
    if (select count(*) from ghostai.watches where expires_at > now()) >= 200 then return '{"ok":false,"why":"full"}'; end if;
    if (select count(*) from ghostai.watches where ip_hash = p_args->>'ip' or endpoint = p_args->>'endpoint') >= 5 then return '{"ok":false,"why":"many"}'; end if;
    insert into ghostai.watches(token_hash,name,endpoint,p256dh,auth,addresses,min_sol,ip_hash)
      values (p_args->>'token', p_args->>'name', p_args->>'endpoint', p_args->>'p256dh', p_args->>'auth', array(select jsonb_array_elements_text(p_args->'addresses')), (p_args->>'min_sol')::numeric, p_args->>'ip') returning * into w;
    return jsonb_build_object('ok', true, 'id', w.id);
  end if;

  select * into w from ghostai.watches where id = (p_args->>'id')::uuid and token_hash = p_args->>'token' and expires_at > now();
  if not found then return '{"ok":false,"why":"gone"}'; end if;
  if p_act = 'get' then
    update ghostai.watches set expires_at = now() + interval '30 days' where id = w.id;
    select coalesce(jsonb_agg(jsonb_build_object('signature',signature,'address',address,'sol',sol,'failed',failed,'at',extract(epoch from at)) order by at desc), '[]') into r
      from (select * from ghostai.watch_events where watch_id = w.id order by at desc limit 100) e;
    return jsonb_build_object('ok', true, 'checked', extract(epoch from w.checked_at), 'troubled', w.fails > 3, 'events', r);
  elsif p_act = 'set' then
    update ghostai.watches set name = p_args->>'name', addresses = array(select jsonb_array_elements_text(p_args->'addresses')), min_sol = (p_args->>'min_sol')::numeric where id = w.id;
    return '{"ok":true}';
  elsif p_act = 'del' then
    delete from ghostai.watches where id = w.id;
    return '{"ok":true}';
  end if;
  raise exception 'unknown';
end $$;
revoke all on function public.ghostai_watch(text,text,jsonb) from public;
grant execute on function public.ghostai_watch(text,text,jsonb) to anon;

-- Once a minute, and only when a watch is due.
select cron.schedule('ghostai-watch', '* * * * *', $$
  select net.http_post(url := 'https://ghostai-tau.vercel.app/api/watch-run', headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ghostai_cron')), body := '{}'::jsonb, timeout_milliseconds := 55000)
  where exists (select 1 from ghostai.watches where next_at <= now())
$$);
