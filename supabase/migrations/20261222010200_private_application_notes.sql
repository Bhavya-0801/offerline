-- Employer notes live in their own table: students can read their own
-- application row, so a note on it would not be private.
create table if not exists public.application_notes (
  application_id uuid primary key references public.job_applications(id) on delete cascade,
  note           text not null default '' check (char_length(note) <= 1000),
  updated_at     timestamptz not null default now()
);

create or replace function private.owns_application(p_application uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.job_applications a
                 join public.org_postings p on p.id = a.posting_id
                 join public.organisations o on o.id = p.org_id
                 where a.id = p_application and o.owner_id = (select auth.uid()))
$$;
revoke all on function private.owns_application(uuid) from public, anon;
grant execute on function private.owns_application(uuid) to authenticated;

alter table public.application_notes enable row level security;
create policy "org manages notes" on public.application_notes for all to authenticated
  using (private.owns_application(application_id)) with check (private.owns_application(application_id));
revoke all on public.application_notes from anon;
grant select, insert, update, delete on public.application_notes to authenticated;

-- job_applications.org_note is no longer used or writable; drop it once confirmed:
-- alter table public.job_applications drop column org_note;
revoke update on public.job_applications from authenticated;
grant update (status) on public.job_applications to authenticated;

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
  new.links := coalesce(array(select l from unnest(new.links) l where l ~ '^https://[^[:space:]]+$'), '{}');
  new.status := 'new';
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;
