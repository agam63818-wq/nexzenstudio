import { NextResponse } from 'next/server';
import { verifyTestPayment } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const body = await request.json() as { razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string };
    const result = await verifyTestPayment({
      providerOrderId: String(body.razorpay_order_id ?? ''),
      paymentId: String(body.razorpay_payment_id ?? ''),
      signature: String(body.razorpay_signature ?? ''),
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Razorpay Test payment verification failed:', error);
    const message = error instanceof Error ? error.message : 'Razorpay Test payment verification failed.';
    return NextResponse.json({ error: message }, { status: /authorized|sign in|confirm|session|auth/i.test(message) ? 403 : 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
