-- Row-level security regression test. Run in the Supabase SQL editor; everything is rolled back.
-- Expected: every "(rows)" test except "A reads own row" returns 0, and every other test says "blocked".
begin;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@test.invalid', '', now(), now(), now(), '{}', '{}'),
       ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@test.invalid', '', now(), now(), now(), '{}', '{}');
insert into public.user_data (user_id, state) values ('00000000-0000-0000-0000-00000000000b', '{"secret":"b-only"}');
create temp table results (test text, outcome text) on commit drop;
grant all on results to authenticated, anon;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
insert into results select 'A reads B row (rows)', (select count(*)::text from public.user_data where user_id = '00000000-0000-0000-0000-00000000000b');
with u as (update public.user_data set state = '{"hacked":true}' where user_id = '00000000-0000-0000-0000-00000000000b' returning 1)
insert into results select 'A updates B row (rows)', (select count(*)::text from u);
with d as (delete from public.user_data where user_id = '00000000-0000-0000-0000-00000000000b' returning 1)
insert into results select 'A deletes B row (rows)', (select count(*)::text from d);
do $$ begin
  begin insert into public.user_data (user_id, state) values ('00000000-0000-0000-0000-00000000000b', '{}'); insert into results values ('A inserts as B', 'ALLOWED');
  exception when others then insert into results values ('A inserts as B', 'blocked ' || sqlstate); end;
  begin perform count(*) from private.error_events; insert into results values ('A reads error logs', 'ALLOWED');
  exception when others then insert into results values ('A reads error logs', 'blocked ' || sqlstate); end;
  begin perform private.apply_retention(); insert into results values ('A runs retention job', 'ALLOWED');
  exception when others then insert into results values ('A runs retention job', 'blocked ' || sqlstate); end;
  begin perform public.check_rate_limit('ip:../../etc', 5, 60); insert into results values ('Malformed rate-limit key', 'ALLOWED');
  exception when others then insert into results values ('Malformed rate-limit key', 'blocked ' || sqlstate); end;
end $$;
insert into public.user_data (user_id, state) values ('00000000-0000-0000-0000-00000000000a', '{"mine":true}');
insert into results select 'A reads own row (rows)', (select count(*)::text from public.user_data where user_id = '00000000-0000-0000-0000-00000000000a');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into results select 'Anon reads any row (rows)', (select count(*)::text from public.user_data);
do $$ begin
  begin perform public.delete_my_account(); insert into results values ('Anon calls delete_my_account', 'ALLOWED');
  exception when others then insert into results values ('Anon calls delete_my_account', 'blocked ' || sqlstate); end;
end $$;
reset role;
select * from results;
rollback;

-- Live job feed: public can read, nobody but the ingest function can write.
begin;
create temp table _jobs_r(t text) on commit drop;
grant insert, select on _jobs_r to anon;
set local role anon;
do $$ begin
  begin insert into public.jobs(id,source,title,company,url,dedupe_key) values ('x','x','x','x','https://x','x'); insert into _jobs_r values ('FAIL insert allowed'); exception when others then insert into _jobs_r values ('ok insert blocked'); end;
  begin update public.jobs set title='hacked' where true; insert into _jobs_r values ('FAIL update allowed'); exception when others then insert into _jobs_r values ('ok update blocked'); end;
  begin delete from public.jobs where true; insert into _jobs_r values ('FAIL delete allowed'); exception when others then insert into _jobs_r values ('ok delete blocked'); end;
  begin perform public.ingest_jobs('unstop', '[]'::jsonb, true, null); insert into _jobs_r values ('FAIL ingest allowed'); exception when others then insert into _jobs_r values ('ok ingest blocked'); end;
  begin perform count(*) from private.job_ingest_runs; insert into _jobs_r values ('FAIL private readable'); exception when others then insert into _jobs_r values ('ok private blocked'); end;
end $$;
select * from _jobs_r;
rollback;
