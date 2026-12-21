import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/supabase/config';

const APP_ROUTES = ['/dashboard', '/applications', '/jobs', '/calendar', '/insights', '/resume', '/interviews', '/practice', '/readiness', '/skills', '/profile', '/settings'];
const AUTH_ROUTES = ['/login', '/signup', '/forgot-password'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // There are no admin routes. Anything that looks like one is a 404, not a hint.
  if (/^\/(admin|wp-admin|phpmyadmin|myadmin|pma|\.env|\.git)(\/|$)/i.test(pathname)) {
    return new NextResponse('Not found', { status: 404 });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: list => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Refreshes the session cookie when needed and validates it with Supabase Auth.
  const { data } = await supabase.auth.getUser();
  const signedIn = Boolean(data.user);

  const isApp = APP_ROUTES.some(r => pathname === r || pathname.startsWith(r + '/'));
  if (isApp && !signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && AUTH_ROUTES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt|sitemap.xml|api/health|api/jobs|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)'],
};
