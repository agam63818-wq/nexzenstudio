import { NextResponse } from 'next/server';
import { GUEST_SESSION_COOKIE, revokeGuestSession } from '@/lib/store/guest';

export const runtime = 'nodejs';

export async function POST() {
  await revokeGuestSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(GUEST_SESSION_COOKIE, '', { httpOnly: true, expires: new Date(0), path: '/' });
  return response;
}
