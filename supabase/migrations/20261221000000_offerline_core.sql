-- Applied to project cbbnclatyfjawkyrbjdh (offerline, ap-south-1) on 2026-12-21.
create schema if not exists private;
revoke all on schema private from anon, authenticated;

create table public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  constraint state_size check (pg_column_size(state) < 2000000)
);
alter table public.user_data enable row level security;
create policy "own row: read" on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "own row: insert" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own row: update" on public.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own row: delete" on public.user_data for delete to authenticated using ((select auth.uid()) = user_id);

create table public.consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  document text not null check (document in ('terms', 'privacy')),
  version text not null check (char_length(version) <= 20),
  accepted_at timestamptz not null default now(),
  primary key (user_id, document, version)
);
alter table public.consents enable row level security;
create policy "own consents: read" on public.consents for select to authenticated using ((select auth.uid()) = user_id);
create policy "own consents: insert" on public.consents for insert to authenticated with check ((select auth.uid()) = user_id);

create table private.rate_limits (key text not null, window_start timestamptz not null, count int not null default 0, primary key (key, window_start));

create table private.error_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source text not null, message text not null, stack text, url text, user_agent text, release text, user_id uuid
);
create index on private.error_events (created_at);

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = v_uid;
end; $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

create or replace function public.healthcheck() returns text language sql stable security invoker set search_path = '' as $$ select 'ok'::text $$;
grant execute on function public.healthcheck() to anon, authenticated;
