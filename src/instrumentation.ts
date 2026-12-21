import type { Instrumentation } from 'next';

/** Server-side error tracking: every unhandled request error is logged to Supabase. */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = await import('@/lib/supabase/config');
    const e = err as Error;
    await createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } }).rpc('log_error', {
      p_source: 'server',
      p_message: `${request.method} ${request.path}: ${e?.message || String(err)}`.slice(0, 1000),
      p_stack: e?.stack?.slice(0, 4000) ?? null,
      p_url: request.path.slice(0, 500),
      p_user_agent: null,
      p_release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local',
    });
  } catch {
    /* ignore */
  }
};
