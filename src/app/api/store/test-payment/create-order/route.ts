import { NextResponse } from 'next/server';
import { createTestPaymentOrder } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';
import { consumeTestPaymentRateLimit } from '@/lib/store/test-rate-limit';
import { getRazorpayConfigDiagnostics } from '@/lib/store/razorpay';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    if (!(await consumeTestPaymentRateLimit(request, 'create'))) {
      return NextResponse.json({ error: 'Too many Test checkout attempts. Please wait before trying again.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '900' } });
    }
    const result = await createTestPaymentOrder();
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Razorpay Test order creation failed:', {
      message: error instanceof Error ? error.message : String(error),
      razorpayConfig: getRazorpayConfigDiagnostics(),
    });
    const message = error instanceof Error && /approved|unavailable|price changed|rate limiter/i.test(error.message)
      ? error.message
      : 'Unable to create a Razorpay Test order right now.';
    const status = /rate limiter is unavailable/i.test(message) ? 503 : 400;
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
