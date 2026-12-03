import { NextResponse } from 'next/server';
import { consumeGuestClaim, GUEST_SESSION_COOKIE } from '@/lib/store/guest';
import { guestSessionTtlSeconds } from '@/lib/store/security';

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

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get('token') ?? '';
    const rawSession = await consumeGuestClaim(token);
    return setGuestCookie(NextResponse.redirect(new URL('/my-purchases', request.url)), rawSession);
  } catch (error) {
    console.error('Guest claim link consumption failed:', error);
    return NextResponse.redirect(new URL('/my-purchases?claim=invalid', request.url));
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { token?: string };
    const rawSession = await consumeGuestClaim(String(body.token ?? ''));
    return setGuestCookie(NextResponse.json({ ok: true }), rawSession);
  } catch (error) {
    console.error('Guest claim consumption failed:', error);
    return NextResponse.json({ error: 'Invalid or expired claim link.' }, { status: 400 });
  }
}
