import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAnonSupabase } from '@/lib/supabase/server';

/*
 * Rate limiting backed by Postgres (public.check_rate_limit), so limits hold across every
 * serverless instance. Signed-in callers are counted per user, everyone else per IP.
 * If the database is unreachable we fall back to a per-instance memory limiter rather than failing open.
 */

const memory = new Map<string, number[]>();
function memoryLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (memory.get(key) || []).filter(t => now - t < windowMs);
  hits.push(now);
  memory.set(key, hits);
  if (memory.size > 5000) memory.clear();
  return hits.length > limit;
}

export function clientIp(req: Request): string {
  const raw = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  return raw.replace(/[^A-Za-z0-9:._-]/g, '').slice(0, 45) || 'unknown';
}

export async function isRateLimited(
  req: Request,
  route: string,
  limit: number,
  windowSeconds: number,
  supabase?: SupabaseClient
): Promise<boolean> {
  const key = `route:${route}:${clientIp(req)}`;
  try {
    const db = supabase ?? getAnonSupabase();
    const { data, error } = await db.rpc('check_rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
    if (error) throw error;
    return data === false;
  } catch {
    return memoryLimited(key, limit, windowSeconds * 1000);
  }
}

/** Project-wide daily cap on paid/quota-limited calls (spend guard). */
export async function globalCapReached(name: string, perDay: number): Promise<boolean> {
  try {
    const { data, error } = await getAnonSupabase().rpc('check_rate_limit', { p_key: `global:${name}`, p_limit: perDay, p_window_seconds: 86400 });
    if (error) throw error;
    return data === false;
  } catch {
    return memoryLimited(`global:${name}`, perDay, 86_400_000);
  }
}

export function tooMany(message = 'Too many requests. Please wait a minute and try again.') {
  return Response.json({ error: message }, { status: 429, headers: { 'Retry-After': '60' } });
}
