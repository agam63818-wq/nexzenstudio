import { NextResponse } from 'next/server';
import { consumeGuestClaim, GUEST_SESSION_COOKIE } from '@/lib/store/guest';
import { guestSessionTtlSeconds } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

function setGuestCookie(response: NextResponse, rawSession: string) {
  response.cookies.set(GUEST_SESSION_COOKIE, rawSession, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: guestSessionTtlSeconds(),
  });
  return response;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

export async function GET(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  const token = new URL(request.url).searchParams.get('token') ?? '';
  const safeToken = escapeHtml(token);
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Open your NexZen Studio library</title></head><body style="font-family:system-ui,sans-serif;max-width:36rem;margin:4rem auto;padding:0 1.25rem;color:#e2e8f0;background:#080b18"><h1>Open your private library</h1><p>This one-time link is ready. Email scanners cannot consume it automatically; click the button to continue.</p><form method="post" action="/api/store/guest/claim"><input type="hidden" name="token" value="${safeToken}"><button type="submit" style="padding:.8rem 1.2rem;border:0;border-radius:999px;background:#9b6dff;color:white;font-weight:700">Open My Library</button></form></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  if (isTestCheckoutConfigured()) return storeDisabledResponse();
  try {
    const contentType = request.headers.get('content-type') ?? '';
    const token = contentType.includes('application/x-www-form-urlencoded')
      ? String((await request.formData()).get('token') ?? '')
      : String(((await request.json()) as { token?: string }).token ?? '');
    const rawSession = await consumeGuestClaim(token);

    if (contentType.includes('application/x-www-form-urlencoded')) {
      return setGuestCookie(NextResponse.redirect(new URL('/my-purchases', request.url), { status: 303 }), rawSession);
    }
    return setGuestCookie(NextResponse.json({ ok: true }), rawSession);
  } catch (error) {
    console.error('Guest claim consumption failed:', error);
    if ((request.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded')) {
      return NextResponse.redirect(new URL('/my-purchases?claim=invalid', request.url), { status: 303 });
    }
    return NextResponse.json({ error: 'Invalid or expired claim link.' }, { status: 400 });
  }
}
