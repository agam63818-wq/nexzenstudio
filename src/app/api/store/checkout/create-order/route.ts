import { NextResponse } from 'next/server';
import { createCheckoutOrder } from '@/lib/store/commerce';
import { getGuestClaimPepperDiagnostics } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  try {
    const body = (await request.json()) as {
      items?: Array<{ slug?: string; quantity?: number }>;
      customerName?: string;
      email?: string;
      customerPhone?: string;
      couponCode?: string;
      salesPageSlug?: string;
    };
    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const clientKey = forwardedFor || request.headers.get('x-real-ip') || 'unknown-client';

    const result = await createCheckoutOrder({
      items: (body.items ?? []).map((item) => ({ slug: String(item.slug ?? ''), quantity: item.quantity })),
      customerName: body.customerName,
      email: body.email,
      customerPhone: body.customerPhone,
      couponCode: body.couponCode,
      salesPageSlug: body.salesPageSlug,
      idempotencyKey: request.headers.get('idempotency-key') ?? undefined,
      rateLimitKey: clientKey,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Store order creation failed:', {
      message: error instanceof Error ? error.message : String(error),
      guestClaimPepper: getGuestClaimPepperDiagnostics(),
    });
    const customerValidationMessage = error instanceof Error && [
      'Enter your full name (2–100 characters).',
      'Enter a valid 10-digit Indian mobile number.',
    ].includes(error.message)
      ? error.message
      : null;
    return NextResponse.json(
      { error: customerValidationMessage ?? 'Unable to create a secure checkout order right now.' },
      { status: 400 },
    );
  }
}
