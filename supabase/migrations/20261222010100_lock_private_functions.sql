-- Signed-in users need schema usage on private for the RLS helper functions;
-- nothing else in private is callable by them.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.owns_org(uuid), private.owns_posting(uuid) to authenticated;
alter default privileges in schema private revoke execute on functions from public;
