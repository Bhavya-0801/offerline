-- Offerline is students-only: remove organisation accounts, postings and in-app applications.
select cron.unschedule('offerline-close-postings') where exists (select 1 from cron.job where jobname = 'offerline-close-postings');

do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'job_applications') then
    alter publication supabase_realtime drop table public.job_applications;
  end if;
end $$;

drop table if exists public.application_notes;
drop table if exists public.job_applications;
drop table if exists public.org_postings;
drop table if exists public.organisations;

drop function if exists private.owns_application(uuid);
drop function if exists private.owns_posting(uuid);
drop function if exists private.owns_org(uuid);
drop function if exists private.is_free_mail(text);
drop function if exists private.organisations_before_write();
drop function if exists private.organisations_republish();
drop function if exists private.org_postings_before_write();
drop function if exists private.org_postings_publish();
drop function if exists private.job_applications_before_insert();
drop function if exists private.job_applications_touch();
drop function if exists private.job_applications_count();
drop function if exists private.close_expired_postings();

-- Signed-in users no longer need anything in the private schema
revoke usage on schema private from authenticated;

delete from public.jobs where source = 'offerline';
alter table public.jobs drop column if exists apply_in_app;

create or replace function public.jobs_feed_status()
returns table (source text, last_success timestamptz, active_jobs bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.source,
         (select max(r.ran_at) from private.job_ingest_runs r where r.source = s.source and r.ok),
         (select count(*) from public.jobs j where j.source = s.source and j.is_active)
  from (values ('unstop'), ('greenhouse'), ('lever'), ('ashby'), ('himalayas')) as s(source);
$$;
