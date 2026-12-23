import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { getServerSupabase } from '@/lib/supabase/server';
import { LEGAL_VERSION } from '@/lib/supabase/config';

/** Handles links from confirmation and password-reset emails (PKCE code or token hash). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = url.searchParams.get('next') || '/dashboard';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
  const supabase = await getServerSupabase();

  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;

  let ok = false;
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    // Google sign-ups agree to the terms on the page before leaving; record it like email sign-ups do.
    const meta = data?.user?.user_metadata;
    if (ok && data.user?.app_metadata?.provider === 'google' && !meta?.terms_version) {
      await supabase.auth.updateUser({ data: { terms_version: LEGAL_VERSION, privacy_version: LEGAL_VERSION, accepted_at: new Date().toISOString() } });
    }
  }
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  const dest = request.nextUrl.clone();
  dest.search = '';
  if (ok) {
    dest.pathname = type === 'recovery' ? '/reset-password' : safeNext;
  } else {
    dest.pathname = '/login';
    dest.searchParams.set('error', url.searchParams.get('error') ? 'google' : 'link');
  }
  return NextResponse.redirect(dest);
}
