import { NextResponse } from 'next/server';
import { inspectCancelledTestOrder } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';
import { consumeTestPaymentRateLimit } from '@/lib/store/test-rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    if (!(await consumeTestPaymentRateLimit(request, 'cancelled'))) {
      return NextResponse.json({ error: 'Too many Test checkout inspection attempts. Please wait before trying again.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '900' } });
    }
    const body = await request.json() as { razorpay_order_id?: string };
    const result = await inspectCancelledTestOrder(String(body.razorpay_order_id ?? ''));
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Razorpay Test cancelled checkout inspection failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to confirm the Razorpay Test cancellation.';
    const status = /rate limiter is unavailable/i.test(message) ? 503 : 400;
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
