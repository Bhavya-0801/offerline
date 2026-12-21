import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

/** Supabase client bound to the signed-in user's session cookies (route handlers, server components). */
export async function getServerSupabase(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: list => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* called from a read-only context; the proxy refreshes cookies instead */
        }
      },
    },
  });
}

/** Anonymous client with no session, for public RPCs (health check, error logging). */
export function getAnonSupabase(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Verifies the caller. Accepts the session cookie or an `Authorization: Bearer <access token>` header.
 * Uses getUser(), which validates the token with Supabase Auth rather than trusting the cookie.
 */
export async function requireUser(req: Request): Promise<{ user: User; supabase: SupabaseClient } | Response> {
  const auth = req.headers.get('authorization');
  let supabase: SupabaseClient;
  if (auth?.startsWith('Bearer ')) {
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: auth } },
    });
  } else {
    supabase = await getServerSupabase();
  }
  const { data, error } = await supabase.auth.getUser(auth?.startsWith('Bearer ') ? auth.slice(7) : undefined);
  if (error || !data.user) {
    return Response.json({ error: 'Sign in to use this feature.' }, { status: 401 });
  }
  return { user: data.user, supabase };
}
