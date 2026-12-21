import { getServerSupabase } from '@/lib/supabase/server';
import { isRateLimited } from '@/lib/server/rate-limit';

/** Receives client-side error reports and stores them in Supabase (private.error_events, kept 30 days). */
export async function POST(req: Request) {
  if (await isRateLimited(req, 'errors', 20, 60)) return new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : null);
  const message = str(body.message, 1000);
  if (!message) return new Response(null, { status: 400 });
  try {
    const supabase = await getServerSupabase();
    await supabase.rpc('log_error', {
      p_source: 'client',
      p_message: message,
      p_stack: str(body.stack, 4000),
      p_url: str(body.url, 500),
      p_user_agent: str(req.headers.get('user-agent'), 300),
      p_release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local',
    });
  } catch {
    /* never let error reporting cause another error */
  }
  return new Response(null, { status: 204 });
}
