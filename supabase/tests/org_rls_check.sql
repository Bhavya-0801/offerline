-- Organisation / application security checks. Run against a project with the
-- organisations migrations applied. Creates three throwaway users and deletes
-- them at the end. Every result should start with "ok".
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hr@acmetest-offerline.in', now(), '{}', '{"account_type":"organisation"}', now(), now()),
 ('22222222-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','student.test@offerline-e2e.in', now(), '{}', '{}', now(), now()),
 ('33333333-3333-4333-8333-333333333333','00000000-0000-0000-0000-000000000000','authenticated','authenticated','attacker@offerline-e2e.in', now(), '{}', '{}', now(), now());

create temp table _t(step text, result text);
grant insert, select on _t to authenticated;
set role authenticated;

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
insert into public.organisations (owner_id, name, website, domain_verified) values ('11111111-1111-4111-8111-111111111111', 'Acme Test Labs', 'https://www.acmetest-offerline.in', false);
insert into public.org_postings (org_id, title, employment_type, work_mode, level, location, description, deadline)
select id, 'Backend Developer Intern', 'internship', 'hybrid', 'intern', 'Pune', repeat('Build APIs and ship features. ', 8), (now() at time zone 'Asia/Kolkata')::date + 20 from public.organisations;
insert into _t select 'org verified from confirmed company email (client sent false)', case when domain_verified then 'ok' else 'FAIL' end from public.organisations;

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
do $$ declare v uuid := (select id from public.org_postings limit 1); begin
  -- RLS hides postings from students, so read the id via the public feed instead
  v := coalesce(v, (select substring(id from 11)::uuid from public.jobs where source = 'offerline' and is_active limit 1));
  insert into public.job_applications (posting_id, applicant_id, name, email, status) values (v, '22222222-2222-4222-8222-222222222222', 'Test Student', 'spoof@evil.com', 'hired');
  insert into _t select 'student apply: email and status forced', case when email = 'student.test@offerline-e2e.in' and status = 'new' then 'ok' else 'FAIL' end from public.job_applications;
  begin insert into public.job_applications (posting_id, applicant_id, name) values (v, '22222222-2222-4222-8222-222222222222', 'Again'); insert into _t values ('duplicate apply', 'FAIL'); exception when others then insert into _t values ('duplicate apply', 'ok blocked'); end;
  begin update public.job_applications set status = 'hired'; insert into _t values ('student self-hire', case when (select status from public.job_applications limit 1) = 'new' then 'ok no rows' else 'FAIL' end); exception when others then insert into _t values ('student self-hire', 'ok blocked'); end;
end $$;

select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', false);
do $$ begin
  insert into _t values ('attacker reads applications', case when (select count(*) from public.job_applications) = 0 then 'ok' else 'FAIL' end);
  insert into _t values ('attacker reads organisations', case when (select count(*) from public.organisations) = 0 then 'ok' else 'FAIL' end);
  insert into _t values ('attacker reads notes', case when (select count(*) from public.application_notes) = 0 then 'ok' else 'FAIL' end);
  begin perform private.close_expired_postings(); insert into _t values ('attacker calls private function', 'FAIL'); exception when others then insert into _t values ('attacker calls private function', 'ok blocked'); end;
  begin insert into public.organisations (owner_id, name, website) values ('11111111-1111-4111-8111-111111111111', 'Fake', 'https://fake.com'); insert into _t values ('attacker creates org for someone else', 'FAIL'); exception when others then insert into _t values ('attacker creates org for someone else', 'ok blocked'); end;
end $$;

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
do $$ begin
  insert into _t values ('org reads its applicant', case when (select count(*) from public.job_applications) = 1 then 'ok' else 'FAIL' end);
  update public.job_applications set status = 'shortlisted';
  insert into _t values ('org shortlists', case when (select status from public.job_applications limit 1) = 'shortlisted' then 'ok' else 'FAIL' end);
  begin update public.job_applications set cover_note = 'edited'; insert into _t values ('org edits applicant text', 'FAIL'); exception when others then insert into _t values ('org edits applicant text', 'ok blocked'); end;
  insert into public.application_notes (application_id, note) select id, 'private' from public.job_applications;
end $$;

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', false);
insert into _t values ('student cannot read employer notes', case when (select count(*) from public.application_notes) = 0 then 'ok' else 'FAIL' end);

reset role;
select * from _t;
delete from auth.users where id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333');
