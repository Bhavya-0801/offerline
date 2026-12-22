-- Organisation accounts: companies post jobs/internships on Offerline and
-- review applications from students.
--
-- organisations      one per owner account; "verified" when the confirmed sign-up
--                    email is on the company's own website domain
-- org_postings       written by the organisation (RLS); published to public.jobs by
--                    the publish-posting edge function, which runs the trust check
-- job_applications   a student applies inside Offerline; the organisation that owns
--                    the posting can read it and change its status

create table if not exists public.organisations (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null unique references auth.users(id) on delete cascade,
  name            text not null check (char_length(btrim(name)) between 2 and 120),
  website         text not null check (website ~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/.*)?$'),
  about           text not null default '' check (char_length(about) <= 1500),
  industry        text not null default '' check (char_length(industry) <= 80),
  city            text not null default '' check (char_length(city) <= 80),
  contact_email   text not null default '',
  email_domain    text not null default '',
  domain_verified boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.org_postings (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  title           text not null check (char_length(btrim(title)) between 3 and 140),
  employment_type text not null check (employment_type in ('internship', 'full_time', 'part_time', 'contract')),
  work_mode       text not null check (work_mode in ('onsite', 'remote', 'hybrid')),
  level           text not null check (level in ('intern', 'entry', 'mid', 'senior')),
  location        text not null check (char_length(btrim(location)) between 2 and 160),
  cities          text[] not null default '{}' check (cardinality(cities) <= 8),
  salary_min      numeric check (salary_min is null or salary_min >= 0),
  salary_max      numeric check (salary_max is null or salary_max >= 0),
  salary_period   text check (salary_period in ('month', 'year')),
  unpaid          boolean not null default false,
  skills          text[] not null default '{}' check (cardinality(skills) <= 15),
  eligibility     text[] not null default '{}' check (cardinality(eligibility) <= 8),
  description     text not null check (char_length(description) between 120 and 6000),
  openings        integer not null default 1 check (openings between 1 and 1000),
  apply_mode      text not null default 'offerline' check (apply_mode in ('offerline', 'external')),
  apply_url       text check (apply_url is null or apply_url ~ '^https://'),
  deadline        date not null,
  status          text not null default 'open' check (status in ('open', 'closed')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (apply_mode = 'offerline' or apply_url is not null),
  check (salary_min is null or salary_max is null or salary_min <= salary_max)
);
create index if not exists org_postings_org_idx on public.org_postings (org_id, created_at desc);

create table if not exists public.job_applications (
  id            uuid primary key default gen_random_uuid(),
  posting_id    uuid not null references public.org_postings(id) on delete cascade,
  applicant_id  uuid not null references auth.users(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 2 and 100),
  email         text not null default '',
  phone         text not null default '' check (char_length(phone) <= 20),
  college       text not null default '' check (char_length(college) <= 150),
  degree        text not null default '' check (char_length(degree) <= 100),
  grad_year     integer check (grad_year is null or grad_year between 2000 and 2040),
  skills        text[] not null default '{}' check (cardinality(skills) <= 25),
  resume_url    text check (resume_url is null or resume_url ~ '^https://'),
  links         text[] not null default '{}' check (cardinality(links) <= 4),
  cover_note    text not null default '' check (char_length(cover_note) <= 2000),
  status        text not null default 'new' check (status in ('new', 'shortlisted', 'interview', 'rejected', 'hired')),
  org_note      text not null default '' check (char_length(org_note) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (posting_id, applicant_id)
);
create index if not exists job_applications_posting_idx on public.job_applications (posting_id, created_at desc);
create index if not exists job_applications_applicant_idx on public.job_applications (applicant_id);

alter table public.jobs add column if not exists apply_in_app boolean not null default false;

-- ---------------------------------------------------------------- helpers

create or replace function private.is_free_mail(p_domain text) returns boolean
language sql immutable set search_path = '' as $$
  select p_domain = any (array['gmail.com','googlemail.com','yahoo.com','yahoo.co.in','yahoo.in','ymail.com','outlook.com',
    'hotmail.com','live.com','msn.com','rediffmail.com','icloud.com','me.com','proton.me','protonmail.com','aol.com',
    'gmx.com','mail.com','zohomail.in','yandex.com'])
$$;

create or replace function private.owns_org(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organisations o where o.id = p_org and o.owner_id = (select auth.uid()))
$$;

create or replace function private.owns_posting(p_posting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_postings p join public.organisations o on o.id = p.org_id
                 where p.id = p_posting and o.owner_id = (select auth.uid()))
$$;
revoke all on function private.owns_org(uuid), private.owns_posting(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.owns_org(uuid), private.owns_posting(uuid) to authenticated;

-- ---------------------------------------------------------------- organisations

create or replace function private.organisations_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_confirmed boolean;
  v_domain text;
  v_host text;
begin
  select u.email, u.email_confirmed_at is not null into v_email, v_confirmed from auth.users u where u.id = new.owner_id;
  v_domain := lower(split_part(coalesce(v_email, ''), '@', 2));
  v_host := lower(regexp_replace(regexp_replace(new.website, '^https://', ''), '[/:].*$', ''));
  v_host := regexp_replace(v_host, '^www\.', '');
  new.name := btrim(new.name);
  new.website := lower(new.website);
  new.contact_email := coalesce(v_email, '');
  new.email_domain := v_domain;
  new.domain_verified := coalesce(v_confirmed, false) and v_domain <> '' and not private.is_free_mail(v_domain)
    and (v_host = v_domain or v_host like '%.' || v_domain or v_domain like '%.' || v_host);
  new.updated_at := now();
  if tg_op = 'INSERT' then new.created_at := now(); end if;
  return new;
end $$;

drop trigger if exists organisations_before_write on public.organisations;
create trigger organisations_before_write before insert or update on public.organisations
  for each row execute function private.organisations_before_write();

alter table public.organisations enable row level security;
drop policy if exists "owner reads organisation" on public.organisations;
drop policy if exists "owner creates organisation" on public.organisations;
drop policy if exists "owner updates organisation" on public.organisations;
drop policy if exists "owner deletes organisation" on public.organisations;
create policy "owner reads organisation" on public.organisations for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner creates organisation" on public.organisations for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner updates organisation" on public.organisations for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner deletes organisation" on public.organisations for delete to authenticated using (owner_id = (select auth.uid()));
revoke all on public.organisations from anon;
grant select, insert, update, delete on public.organisations to authenticated;

-- ---------------------------------------------------------------- postings

create or replace function private.org_postings_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_open int; v_today int;
begin
  new.title := btrim(new.title);
  new.location := btrim(new.location);
  new.updated_at := now();
  if new.apply_mode = 'offerline' then new.apply_url := null; end if;
  if new.status = 'open' and new.deadline < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'The application deadline has already passed.' using errcode = '22023';
  end if;
  if new.deadline > (now() at time zone 'Asia/Kolkata')::date + 120 then
    raise exception 'Set a deadline within 120 days.' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
    select count(*) into v_open from public.org_postings where org_id = new.org_id and status = 'open';
    if v_open >= 25 then raise exception 'You can have up to 25 open postings. Close one first.' using errcode = '22023'; end if;
    select count(*) into v_today from public.org_postings where org_id = new.org_id and created_at > now() - interval '1 day';
    if v_today >= 15 then raise exception 'Daily posting limit reached. Try again tomorrow.' using errcode = '22023'; end if;
  else
    new.org_id := old.org_id;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists org_postings_before_write on public.org_postings;
create trigger org_postings_before_write before insert or update on public.org_postings
  for each row execute function private.org_postings_before_write();

-- Publish to the public job feed (the edge function runs the trust check)
create or replace function private.org_postings_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.jobs where id = 'offerline:' || old.id;
    return old;
  end if;
  if new.status = 'closed' then
    update public.jobs set is_active = false, closed_at = now() where id = 'offerline:' || new.id and is_active;
  else
    perform net.http_post(
      url := 'https://cbbnclatyfjawkyrbjdh.supabase.co/functions/v1/publish-posting',
      body := jsonb_build_object('posting_id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 20000);
  end if;
  return new;
end $$;

drop trigger if exists org_postings_publish on public.org_postings;
create trigger org_postings_publish after insert or update or delete on public.org_postings
  for each row execute function private.org_postings_publish();

alter table public.org_postings enable row level security;
drop policy if exists "org reads own postings" on public.org_postings;
drop policy if exists "org creates postings" on public.org_postings;
drop policy if exists "org updates postings" on public.org_postings;
drop policy if exists "org deletes postings" on public.org_postings;
create policy "org reads own postings" on public.org_postings for select to authenticated using (private.owns_org(org_id));
create policy "org creates postings" on public.org_postings for insert to authenticated with check (private.owns_org(org_id));
create policy "org updates postings" on public.org_postings for update to authenticated using (private.owns_org(org_id)) with check (private.owns_org(org_id));
create policy "org deletes postings" on public.org_postings for delete to authenticated using (private.owns_org(org_id));
revoke all on public.org_postings from anon;
grant select, insert, update, delete on public.org_postings to authenticated;

-- Republish an organisation's open postings when its name or verification changes
create or replace function private.organisations_republish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name or new.domain_verified is distinct from old.domain_verified then
    update public.org_postings set updated_at = now() where org_id = new.id and status = 'open';
  end if;
  return new;
end $$;
drop trigger if exists organisations_republish on public.organisations;
create trigger organisations_republish after update on public.organisations
  for each row execute function private.organisations_republish();

-- ---------------------------------------------------------------- applications

create or replace function private.job_applications_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_posting public.org_postings; v_recent int; v_is_org boolean;
begin
  select * into v_posting from public.org_postings where id = new.posting_id;
  if not found or v_posting.status <> 'open' or v_posting.apply_mode <> 'offerline'
     or v_posting.deadline < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'This posting is not accepting applications.' using errcode = '22023';
  end if;
  select exists (select 1 from public.organisations where owner_id = new.applicant_id) into v_is_org;
  if v_is_org then raise exception 'Organisation accounts cannot apply to postings.' using errcode = '22023'; end if;
  select count(*) into v_recent from public.job_applications where applicant_id = new.applicant_id and created_at > now() - interval '1 day';
  if v_recent >= 30 then raise exception 'Daily application limit reached. Try again tomorrow.' using errcode = '22023'; end if;
  select coalesce(u.email, '') into new.email from auth.users u where u.id = new.applicant_id;
  new.name := btrim(new.name);
  new.status := 'new';
  new.org_note := '';
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists job_applications_before_insert on public.job_applications;
create trigger job_applications_before_insert before insert on public.job_applications
  for each row execute function private.job_applications_before_insert();

create or replace function private.job_applications_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists job_applications_touch on public.job_applications;
create trigger job_applications_touch before update on public.job_applications
  for each row execute function private.job_applications_touch();

-- Keep the public applicant count on the job card in step
create or replace function private.job_applications_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_posting uuid := coalesce(new.posting_id, old.posting_id);
begin
  update public.jobs set applicants = (select count(*) from public.job_applications where posting_id = v_posting)
  where id = 'offerline:' || v_posting;
  return null;
end $$;
drop trigger if exists job_applications_count on public.job_applications;
create trigger job_applications_count after insert or delete on public.job_applications
  for each row execute function private.job_applications_count();

alter table public.job_applications enable row level security;
drop policy if exists "applicant reads own applications" on public.job_applications;
drop policy if exists "applicant applies" on public.job_applications;
drop policy if exists "applicant withdraws" on public.job_applications;
drop policy if exists "org reads applications" on public.job_applications;
drop policy if exists "org updates applications" on public.job_applications;
create policy "applicant reads own applications" on public.job_applications for select to authenticated using (applicant_id = (select auth.uid()));
create policy "applicant applies" on public.job_applications for insert to authenticated with check (applicant_id = (select auth.uid()));
create policy "applicant withdraws" on public.job_applications for delete to authenticated using (applicant_id = (select auth.uid()));
create policy "org reads applications" on public.job_applications for select to authenticated using (private.owns_posting(posting_id));
create policy "org updates applications" on public.job_applications for update to authenticated using (private.owns_posting(posting_id)) with check (private.owns_posting(posting_id));
revoke all on public.job_applications from anon;
revoke update on public.job_applications from authenticated;
grant select, insert, delete on public.job_applications to authenticated;
grant update (status, org_note) on public.job_applications to authenticated;

-- Live updates: organisations see new applicants, students see status changes
alter table public.job_applications replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'job_applications') then
    alter publication supabase_realtime add table public.job_applications;
  end if;
end $$;

-- Feed status includes Offerline postings
create or replace function public.jobs_feed_status()
returns table (source text, last_success timestamptz, active_jobs bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.source,
         case when s.source = 'offerline' then (select max(first_seen) from public.jobs j where j.source = 'offerline')
              else (select max(r.ran_at) from private.job_ingest_runs r where r.source = s.source and r.ok) end,
         (select count(*) from public.jobs j where j.source = s.source and j.is_active)
  from (values ('offerline'), ('unstop'), ('greenhouse'), ('lever'), ('ashby'), ('himalayas')) as s(source);
$$;

-- Close postings whose deadline has passed (runs with the job retention job)
create or replace function private.close_expired_postings() returns void
language sql security definer set search_path = '' as $$
  update public.org_postings set status = 'closed'
  where status = 'open' and deadline < (now() at time zone 'Asia/Kolkata')::date;
$$;
select cron.unschedule('offerline-close-postings') where exists (select 1 from cron.job where jobname = 'offerline-close-postings');
select cron.schedule('offerline-close-postings', '35 18 * * *', $$select private.close_expired_postings()$$);
