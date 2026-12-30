-- Agents that keep working after the app is closed, and the public agent directory. Same private schema, server secret and timer secret as watch.sql.
-- A task is stored encrypted with the server's key. A report is stored encrypted to the browser that asked for it, so the server cannot read it again.
create table ghostai.jobs (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  address text not null unique check (length(address) between 32 and 44),
  endpoint text not null check (length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  pub text not null check (length(pub) < 200),
  task text not null check (length(task) < 12000),
  fails int not null default 0,
  last_at timestamptz,
  next_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index on ghostai.jobs (next_at);
create table ghostai.job_reports (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references ghostai.jobs(id) on delete cascade,
  at timestamptz not null default now(),
  body text not null check (length(body) < 60000)
);
create index on ghostai.job_reports (job_id, at);
create table ghostai.shared_agents (
  id uuid primary key default gen_random_uuid(),
  address text not null check (length(address) between 32 and 44),
  name text not null check (length(name) between 1 and 50),
  about text not null check (length(about) between 1 and 160),
  card text not null check (length(card) < 12000),
  hidden boolean not null default false,
  adds int not null default 0,
  created_at timestamptz not null default now()
);
create table ghostai.shared_marks (
  agent_id uuid not null references ghostai.shared_agents(id) on delete cascade,
  who text not null check (length(who) < 60),
  kind text not null check (kind in ('add','report')),
  primary key (agent_id, who, kind)
);
alter table ghostai.jobs enable row level security;
alter table ghostai.job_reports enable row level security;
alter table ghostai.shared_agents enable row level security;
alter table ghostai.shared_marks enable row level security;
revoke all on ghostai.jobs, ghostai.job_reports, ghostai.shared_agents, ghostai.shared_marks from public, anon, authenticated;

create or replace function public.ghostai_job(p_secret text, p_act text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j ghostai.jobs; r jsonb; k text;
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  if p_act in ('due','done') then
    select decrypted_secret into k from vault.decrypted_secrets where name = 'ghostai_cron';
    if k is null or encode(sha256(convert_to(coalesce(p_args->>'cron',''),'UTF8')),'hex') <> encode(sha256(convert_to(k,'UTF8')),'hex') then return '{"ok":false}'; end if;
  end if;
  if p_act = 'due' then
    delete from ghostai.jobs where expires_at < now() or fails > 6;
    delete from ghostai.job_reports where at < now() - interval '14 days';
    -- The next turn is booked before the work starts, so one job can never run twice in a day.
    with d as (select id from ghostai.jobs where next_at <= now() order by next_at limit 2 for update skip locked),
    u as (update ghostai.jobs x set next_at = now() + interval '1 day' from d where x.id = d.id returning x.*)
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'address',address,'endpoint',endpoint,'p256dh',p256dh,'auth',auth,'pub',pub,'task',task)), '[]') into r from u;
    return jsonb_build_object('ok', true, 'due', r);
  elsif p_act = 'done' then
    if (p_args->>'gone')::boolean then delete from ghostai.jobs where id = (p_args->>'id')::uuid; return '{"ok":true}'; end if;
    update ghostai.jobs set fails = case when (p_args->>'good')::boolean then 0 else fails + 1 end, last_at = case when (p_args->>'good')::boolean then now() else last_at end,
      next_at = case when not (p_args->>'good')::boolean and fails < 2 then now() + interval '20 minutes' else next_at end where id = (p_args->>'id')::uuid;
    if not found then return '{"ok":false}'; end if;
    if p_args->>'body' is not null then insert into ghostai.job_reports(job_id, body) values ((p_args->>'id')::uuid, p_args->>'body'); end if;
    return '{"ok":true}';
  elsif p_act = 'add' then
    perform pg_advisory_xact_lock(7301985);
    if exists(select 1 from ghostai.jobs where address = p_args->>'address' and expires_at > now()) then return '{"ok":false,"why":"one"}'; end if;
    delete from ghostai.jobs where address = p_args->>'address';
    if (select count(*) from ghostai.jobs where expires_at > now()) >= 30 then return '{"ok":false,"why":"full"}'; end if;
    insert into ghostai.jobs(token_hash,address,endpoint,p256dh,auth,pub,task) values (p_args->>'token',p_args->>'address',p_args->>'endpoint',p_args->>'p256dh',p_args->>'auth',p_args->>'pub',p_args->>'task') returning * into j;
    return jsonb_build_object('ok', true, 'id', j.id);
  elsif p_act = 'clear' then
    -- For someone who lost the browser that started it. The caller has checked the wallet's signature.
    delete from ghostai.jobs where address = p_args->>'address'; return '{"ok":true}';
  end if;
  select * into j from ghostai.jobs where id = (p_args->>'id')::uuid and token_hash = p_args->>'token' and expires_at > now();
  if not found then return '{"ok":false,"why":"gone"}'; end if;
  if p_act = 'get' then
    update ghostai.jobs set expires_at = now() + interval '30 days' where id = j.id;
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'at',extract(epoch from at),'body',body) order by at desc), '[]') into r from (select * from ghostai.job_reports where job_id = j.id order by at desc limit 7) x;
    return jsonb_build_object('ok', true, 'last', extract(epoch from j.last_at), 'next', extract(epoch from j.next_at), 'troubled', j.fails > 0, 'reports', r);
  elsif p_act = 'set' then update ghostai.jobs set task = p_args->>'task' where id = j.id; return '{"ok":true}';
  elsif p_act = 'del' then delete from ghostai.jobs where id = j.id; return '{"ok":true}';
  end if;
  raise exception 'unknown';
end $$;
revoke all on function public.ghostai_job(text,text,jsonb) from public;
grant execute on function public.ghostai_job(text,text,jsonb) to anon;

create or replace function public.ghostai_directory(p_secret text, p_act text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; i uuid; c int;
begin
  if encode(sha256(convert_to(p_secret,'UTF8')),'hex') <> '<SHA256>' then raise exception 'not allowed'; end if;
  if p_act = 'list' then
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'about',about,'card',card,'adds',adds,'by',left(address,4)||'…'||right(address,4),'mine',address = p_args->>'address') order by adds desc, created_at desc), '[]') into r
      from (select * from ghostai.shared_agents where not hidden order by adds desc, created_at desc limit 60) x;
    return jsonb_build_object('ok', true, 'agents', r);
  elsif p_act = 'add' then
    perform pg_advisory_xact_lock(7301986);
    if (select count(*) from ghostai.shared_agents where address = p_args->>'address') >= 5 then return '{"ok":false,"why":"many"}'; end if;
    if (select count(*) from ghostai.shared_agents) >= 1000 then return '{"ok":false,"why":"full"}'; end if;
    if exists(select 1 from ghostai.shared_agents where lower(name) = lower(p_args->>'name')) then return '{"ok":false,"why":"name"}'; end if;
    insert into ghostai.shared_agents(address,name,about,card) values (p_args->>'address',p_args->>'name',p_args->>'about',p_args->>'card') returning id into i;
    return jsonb_build_object('ok', true, 'id', i);
  end if;
  i := (p_args->>'id')::uuid;
  if p_act = 'remove' then delete from ghostai.shared_agents where id = i and address = p_args->>'address'; return jsonb_build_object('ok', found);
  elsif p_act in ('mark_add','mark_report') then
    if not exists(select 1 from ghostai.shared_agents where id = i) then return '{"ok":false}'; end if;
    insert into ghostai.shared_marks values (i, p_args->>'who', substr(p_act, 6)) on conflict do nothing;
    get diagnostics c = row_count;
    if c = 1 and p_act = 'mark_add' then update ghostai.shared_agents set adds = adds + 1 where id = i; end if;
    if p_act = 'mark_report' and (select count(*) from ghostai.shared_marks where agent_id = i and kind = 'report') >= 3 then update ghostai.shared_agents set hidden = true where id = i; end if;
    return '{"ok":true}';
  end if;
  raise exception 'unknown';
end $$;
revoke all on function public.ghostai_directory(text,text,jsonb) from public;
grant execute on function public.ghostai_directory(text,text,jsonb) to anon;

select cron.schedule('ghostai-jobs', '*/2 * * * *', $$
  select net.http_post(url := 'https://ghostai-tau.vercel.app/api/job-run', headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ghostai_cron')), body := '{}'::jsonb, timeout_milliseconds := 110000)
  where exists (select 1 from ghostai.jobs where next_at <= now())
$$);
