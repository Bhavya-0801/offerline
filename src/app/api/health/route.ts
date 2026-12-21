import { getAnonSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Uptime probe: checks the app and the database. Returns 503 if the database is unreachable. */
export async function GET() {
  const started = Date.now();
  let database: 'ok' | 'down' = 'down';
  try {
    const { data, error } = await getAnonSupabase().rpc('healthcheck');
    if (!error && data === 'ok') database = 'ok';
  } catch {
    /* reported below */
  }
  const ok = database === 'ok';
  return Response.json(
    { status: ok ? 'ok' : 'degraded', database, latencyMs: Date.now() - started, release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local' },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
  );
}
