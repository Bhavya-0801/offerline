-- Live India job feed.
-- Rows are written only by the ingest-jobs edge function (service role) through
-- public.ingest_jobs(); everyone can read active rows. Changes stream to the
-- app over Supabase Realtime.

create table if not exists public.jobs (
  id               text primary key,                 -- "<source>:<external id>"
  source           text not null,                    -- unstop | greenhouse | lever | ashby | himalayas
  title            text not null,
  company          text not null,
  company_logo     text,
  location         text not null default 'India',
  cities           text[] not null default '{}',
  work_mode        text not null default 'onsite',   -- onsite | remote | hybrid
  employment_type  text not null default 'full_time',-- internship | full_time | part_time | contract
  level            text not null default 'entry',    -- intern | entry | mid | senior
  salary_min       numeric,
  salary_max       numeric,
  salary_period    text,                             -- month | year
  skills           text[] not null default '{}',
  eligibility      text[] not null default '{}',
  excerpt          text not null default '',
  url              text not null check (url ~ '^https://'),
  posted_at        timestamptz not null default now(),
  deadline         timestamptz,
  applicants       integer,
  views            integer,
  verified_employer boolean not null default false,
  trust_score      smallint not null default 100 check (trust_score between 0 and 100),
  trust_flags      jsonb not null default '[]'::jsonb,
  dedupe_key       text not null,                    -- company + normalised title
  first_seen       timestamptz not null default now(),
  last_seen        timestamptz not null default now(),
  closed_at        timestamptz,
  is_active        boolean not null default true
);

create index if not exists jobs_active_posted_idx on public.jobs (is_active, posted_at desc);
create index if not exists jobs_dedupe_idx on public.jobs (dedupe_key);
create index if not exists jobs_source_idx on public.jobs (source, is_active);

alter table public.jobs enable row level security;
alter table public.jobs replica identity full;

drop policy if exists "jobs are public to read" on public.jobs;
create policy "jobs are public to read" on public.jobs
  for select to anon, authenticated
  using (is_active or closed_at > now() - interval '3 days');

revoke insert, update, delete, truncate on public.jobs from anon, authenticated;
grant select on public.jobs to anon, authenticated;

-- Realtime
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'jobs') then
    alter publication supabase_realtime add table public.jobs;
  end if;
end $$;

-- Ingest run log
create table if not exists private.job_ingest_runs (
  id          bigserial primary key,
  source      text not null,
  ran_at      timestamptz not null default now(),
  ok          boolean not null,
  fetched     integer not null default 0,
  inserted    integer not null default 0,
  closed      integer not null default 0,
  error       text
);
create index if not exists job_ingest_runs_source_idx on private.job_ingest_runs (source, ran_at desc);

-- Upsert one source's batch. p_complete = true means the batch is the source's
-- whole current list, so anything from that source not in it has closed.
create or replace function public.ingest_jobs(p_source text, p_jobs jsonb, p_complete boolean default true, p_error text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_inserted int := 0;
  v_closed int := 0;
  v_count int := coalesce(jsonb_array_length(p_jobs), 0);
begin
  if p_source !~ '^[a-z0-9_-]{2,40}$' then
    raise exception 'bad source';
  end if;

  if p_error is not null and v_count = 0 then
    insert into private.job_ingest_runs(source, ok, error) values (p_source, false, left(p_error, 500));
    return jsonb_build_object('ok', false);
  end if;

  with incoming as (
    select * from jsonb_to_recordset(p_jobs) as x(
      id text, title text, company text, company_logo text, location text, cities text[],
      work_mode text, employment_type text, level text, salary_min numeric, salary_max numeric,
      salary_period text, skills text[], eligibility text[], excerpt text, url text,
      posted_at timestamptz, deadline timestamptz, applicants int, views int,
      verified_employer boolean, trust_score int, trust_flags jsonb, dedupe_key text)
    where x.id is not null and x.url ~ '^https://' and length(x.title) between 1 and 300
  ), up as (
    insert into public.jobs as j (id, source, title, company, company_logo, location, cities, work_mode,
      employment_type, level, salary_min, salary_max, salary_period, skills, eligibility, excerpt, url,
      posted_at, deadline, applicants, views, verified_employer, trust_score, trust_flags, dedupe_key,
      first_seen, last_seen, closed_at, is_active)
    select i.id, p_source, left(i.title, 300), left(coalesce(i.company, 'Unknown'), 200), i.company_logo,
      left(coalesce(i.location, 'India'), 200), coalesce(i.cities, '{}'), coalesce(i.work_mode, 'onsite'),
      coalesce(i.employment_type, 'full_time'), coalesce(i.level, 'entry'), i.salary_min, i.salary_max,
      i.salary_period, coalesce(i.skills, '{}'), coalesce(i.eligibility, '{}'), left(coalesce(i.excerpt, ''), 600),
      i.url, coalesce(i.posted_at, v_now), i.deadline, i.applicants, i.views, coalesce(i.verified_employer, false),
      greatest(0, least(100, coalesce(i.trust_score, 100))), coalesce(i.trust_flags, '[]'::jsonb),
      coalesce(i.dedupe_key, lower(i.company || '|' || i.title)), v_now, v_now, null, true
    from incoming i
    on conflict (id) do update set
      title = excluded.title, company = excluded.company, company_logo = excluded.company_logo,
      location = excluded.location, cities = excluded.cities, work_mode = excluded.work_mode,
      employment_type = excluded.employment_type, level = excluded.level,
      salary_min = excluded.salary_min, salary_max = excluded.salary_max, salary_period = excluded.salary_period,
      skills = excluded.skills, eligibility = excluded.eligibility, excerpt = excluded.excerpt, url = excluded.url,
      posted_at = least(j.posted_at, excluded.posted_at), deadline = excluded.deadline,
      applicants = excluded.applicants, views = excluded.views, verified_employer = excluded.verified_employer,
      trust_score = excluded.trust_score, trust_flags = excluded.trust_flags, dedupe_key = excluded.dedupe_key,
      last_seen = v_now, closed_at = null, is_active = true
    -- skip no-op writes so Realtime only fires on real changes
    where (j.title, j.applicants, j.trust_score, j.deadline, j.is_active, j.salary_max)
      is distinct from (excluded.title, excluded.applicants, excluded.trust_score, excluded.deadline, true, excluded.salary_max)
       or j.last_seen < v_now - interval '6 hours'
    returning (xmax = 0) as is_new
  )
  select count(*) filter (where is_new) into v_inserted from up;

  -- keep last_seen current for unchanged rows without emitting row updates every run
  -- (they are refreshed at most every 6 hours above); closing uses the 6h window too.
  if p_complete and v_count > 0 then
    with gone as (
      update public.jobs j set is_active = false, closed_at = v_now
      where j.source = p_source and j.is_active
        and not exists (select 1 from jsonb_array_elements(p_jobs) e where e->>'id' = j.id)
      returning 1
    ) select count(*) into v_closed from gone;
  end if;

  -- Deadline passed => closed; listings with no deadline expire after 60 days
  update public.jobs set is_active = false, closed_at = v_now
  where is_active and ((deadline is not null and deadline < v_now)
     or (deadline is null and not verified_employer and posted_at < v_now - interval '60 days'));

  -- Ghost-job signal: same company + role posted again under a new listing
  update public.jobs j
  set trust_flags = j.trust_flags || jsonb_build_array(jsonb_build_object(
        'code', 'reposted', 'tone', 'warn',
        'label', 'Reposted — this role was listed before and closed')),
      trust_score = greatest(0, j.trust_score - 10)
  where j.source = p_source and j.is_active and j.first_seen = v_now
    and not (j.trust_flags @> '[{"code":"reposted"}]')
    and exists (select 1 from public.jobs o where o.dedupe_key = j.dedupe_key and o.id <> j.id
                and o.first_seen < v_now - interval '1 day');

  insert into private.job_ingest_runs(source, ok, fetched, inserted, closed, error)
  values (p_source, true, v_count, v_inserted, v_closed, left(p_error, 500));

  return jsonb_build_object('ok', true, 'fetched', v_count, 'inserted', v_inserted, 'closed', v_closed);
end $$;

revoke all on function public.ingest_jobs(text, jsonb, boolean, text) from public, anon, authenticated;
grant execute on function public.ingest_jobs(text, jsonb, boolean, text) to service_role;

-- Throttle check for the edge function (stops anyone hammering the sources)
create or replace function public.ingest_due(p_source text, p_min_seconds int)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from private.job_ingest_runs
    where source = p_source and ran_at > now() - make_interval(secs => p_min_seconds)
  );
$$;
revoke all on function public.ingest_due(text, int) from public, anon, authenticated;
grant execute on function public.ingest_due(text, int) to service_role;

-- Freshness for the UI ("updated 3 min ago")
create or replace function public.jobs_feed_status()
returns table (source text, last_success timestamptz, active_jobs bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.source,
         (select max(r.ran_at) from private.job_ingest_runs r where r.source = s.source and r.ok),
         (select count(*) from public.jobs j where j.source = s.source and j.is_active)
  from (values ('unstop'), ('greenhouse'), ('lever'), ('ashby'), ('himalayas')) as s(source);
$$;
revoke all on function public.jobs_feed_status() from public;
grant execute on function public.jobs_feed_status() to anon, authenticated;

-- Retention: drop closed listings after 30 days and run logs after 14 days
create or replace function private.apply_job_retention()
returns void
language sql
security definer
set search_path = public, private, pg_temp
as $$
  delete from public.jobs where not is_active and closed_at < now() - interval '30 days';
  delete from private.job_ingest_runs where ran_at < now() - interval '14 days';
$$;

select cron.unschedule('offerline-job-retention') where exists (select 1 from cron.job where jobname = 'offerline-job-retention');
select cron.schedule('offerline-job-retention', '45 20 * * *', $$select private.apply_job_retention()$$);
