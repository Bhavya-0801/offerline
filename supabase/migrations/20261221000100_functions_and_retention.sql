-- Rate limiting, error logging, data retention (hardened versions as applied).
create or replace function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_key text; v_window timestamptz; v_count int;
begin
  if p_key is null or char_length(p_key) > 120 or p_key !~ '^(ip|global|route):[A-Za-z0-9:._-]+$'
     or p_limit < 1 or p_limit > 100000 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit arguments';
  end if;
  v_key := case when p_key like 'global:%' then p_key
                when v_uid is not null then 'user:' || v_uid::text || ':' || split_part(p_key, ':', 2)
                else p_key end;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into private.rate_limits as r (key, window_start, count) values (v_key, v_window, 1)
  on conflict (key, window_start) do update set count = r.count + 1 returning count into v_count;
  return v_count <= p_limit;
end; $$;
revoke all on function public.check_rate_limit(text, int, int) from public;
grant execute on function public.check_rate_limit(text, int, int) to anon, authenticated;

create or replace function public.log_error(p_source text, p_message text, p_stack text, p_url text, p_user_agent text, p_release text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_window timestamptz := date_trunc('minute', now()); v_count int;
begin
  if p_source not in ('client', 'server') then raise exception 'bad source'; end if;
  insert into private.rate_limits as r (key, window_start, count) values ('global:errors', v_window, 1)
  on conflict (key, window_start) do update set count = r.count + 1 returning count into v_count;
  if v_count > 120 then return; end if;
  insert into private.error_events (source, message, stack, url, user_agent, release, user_id)
  values (p_source, left(coalesce(p_message, ''), 1000), left(p_stack, 4000), left(p_url, 500), left(p_user_agent, 300), left(p_release, 60), auth.uid());
end; $$;
revoke all on function public.log_error(text, text, text, text, text, text) from public;
grant execute on function public.log_error(text, text, text, text, text, text) to anon, authenticated;

create or replace view private.recent_errors as
  select created_at, source, message, url, release from private.error_events order by created_at desc limit 200;

create extension if not exists pg_cron with schema pg_catalog;
create or replace function private.apply_retention() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.error_events where created_at < now() - interval '30 days';
  delete from private.rate_limits where window_start < now() - interval '2 days';
  delete from auth.users u using public.user_data d where d.user_id = u.id and d.last_active_at < now() - interval '24 months';
  delete from auth.users where email_confirmed_at is null and created_at < now() - interval '30 days';
end; $$;
revoke all on function private.apply_retention() from public, anon, authenticated;
select cron.schedule('offerline-retention', '30 20 * * *', $$select private.apply_retention()$$);
