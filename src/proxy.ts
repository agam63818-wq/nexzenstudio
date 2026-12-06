import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isRetiredPath } from '@/lib/nav';

interface CookieToSet {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

const GONE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'public, max-age=300, s-maxage=300',
};

/** HTTP 410 for sections that are no longer part of the public site. */
function goneResponse(pathname: string) {
  if (pathname === '/rss.xml') {
    return new NextResponse('This feed is no longer available.', {
      status: 410,
      headers: { ...GONE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Page no longer available | NexZen Studio</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080617;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px}main{max-width:32rem}h1{font-size:1.75rem;margin:0 0 .75rem;color:#fff}p{color:#cbd5e1;line-height:1.6}a{color:#c4b5fd}</style></head><body><main><h1>This page is no longer available</h1><p>It has been permanently removed from NexZen Studio.</p><p><a href="/store">Browse the Digital Store</a> &middot; <a href="/">Go to the homepage</a></p></main></body></html>`;
  return new NextResponse(html, { status: 410, headers: GONE_HEADERS });
}

/**
 * 1. Answers retired public sections (see RETIRED_* in lib/nav) with 410 Gone.
 * 2. Protects /admin/* (except the login page). Unauthenticated users, or
 *    authenticated users who are not registered admins, are redirected to login.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isRetiredPath(pathname)) return goneResponse(pathname);

  // Public: the login page itself.
  if (pathname === '/admin/login') return NextResponse.next();

  const response = NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // If not configured yet, send to login rather than crashing.
  if (!url || !anon) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  // Must exist in the admins table.
  const { data: admin } = await supabase
    .from('admins')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (!admin) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/prompts/:path*',
    '/apks/:path*',
    '/games/:path*',
    '/tools/:path*',
    '/resources/:path*',
    '/blog/:path*',
    '/gallery/:path*',
    '/images',
    '/videos',
    '/rss.xml',
  ],
};
