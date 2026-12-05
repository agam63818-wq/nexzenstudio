import { NextResponse } from 'next/server';
import { inspectFailedTestPayment } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const body = await request.json() as { razorpay_order_id?: string; razorpay_payment_id?: string };
    const result = await inspectFailedTestPayment({
      providerOrderId: String(body.razorpay_order_id ?? ''),
      paymentId: String(body.razorpay_payment_id ?? ''),
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Razorpay Test failed payment inspection failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to confirm the Razorpay Test failure.';
    return NextResponse.json({ error: message }, { status: /authorized|sign in|confirm|session|auth/i.test(message) ? 403 : 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
