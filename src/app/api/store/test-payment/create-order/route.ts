import { NextResponse } from 'next/server';
import { createTestPaymentOrder } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

export async function POST() {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const result = await createTestPaymentOrder();
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Razorpay Test order creation failed:', error);
    const message = error instanceof Error && /authorized|sign in|confirm|approved|unavailable|price changed/i.test(error.message)
      ? error.message
      : 'Unable to create a Razorpay Test order right now.';
    return NextResponse.json({ error: message }, { status: /authorized|sign in|confirm|session|auth/i.test(message) ? 403 : 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
