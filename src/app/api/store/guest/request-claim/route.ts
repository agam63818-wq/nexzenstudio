import { NextResponse } from 'next/server';
import { requestGuestClaim } from '@/lib/store/guest';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  if (isTestCheckoutConfigured()) return storeDisabledResponse();
  try {
    const body = (await request.json()) as { email?: string };
    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const clientKey = forwardedFor || request.headers.get('x-real-ip') || 'unknown-client';
    await requestGuestClaim(String(body.email ?? ''), `${String(body.email ?? '')}:${clientKey}`);
    // Deliberately generic to avoid revealing whether an email has purchases.
    return NextResponse.json({ ok: true, message: 'If purchases exist for that email, a secure library link will arrive shortly.' });
  } catch (error) {
    console.error('Guest claim request failed:', error);
    return NextResponse.json({ error: 'Unable to request a library link right now.' }, { status: 400 });
  }
}
