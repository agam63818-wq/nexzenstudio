import { NextResponse } from 'next/server';
import { createCheckoutOrder } from '@/lib/store/commerce';
import { requireTestBuyerOrResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const access = await requireTestBuyerOrResponse();
  if ('response' in access) return access.response;

  try {
    const body = (await request.json()) as {
      items?: Array<{ slug?: string; quantity?: number }>;
      email?: string;
      couponCode?: string;
      salesPageSlug?: string;
    };
    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const clientKey = forwardedFor || request.headers.get('x-real-ip') || 'unknown-client';
    const result = await createCheckoutOrder({
      items: (body.items ?? []).map((item) => ({ slug: String(item.slug ?? ''), quantity: item.quantity })),
      // The server uses the confirmed Production Auth email. This field is
      // retained only for the shared input shape and is never authorization.
      email: body.email,
      couponCode: body.couponCode,
      salesPageSlug: body.salesPageSlug,
      idempotencyKey: request.headers.get('idempotency-key') ?? undefined,
      rateLimitKey: clientKey,
    }, access.buyer.context);
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Test Mode order creation failed:', error);
    return NextResponse.json({ error: 'Unable to create a secure Test Mode checkout order right now.' }, { status: 400 });
  }
}
