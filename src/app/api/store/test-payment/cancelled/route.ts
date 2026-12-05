import { NextResponse } from 'next/server';
import { inspectCancelledTestOrder } from '@/lib/store/test-payment';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestPaymentConfigurationReady()) return NextResponse.json({ error: 'Razorpay Test checkout is not enabled.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const body = await request.json() as { razorpay_order_id?: string };
    const result = await inspectCancelledTestOrder(String(body.razorpay_order_id ?? ''));
    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Razorpay Test cancelled checkout inspection failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to confirm the Razorpay Test cancellation.';
    return NextResponse.json({ error: message }, { status: /authorized|sign in|confirm|session|auth/i.test(message) ? 403 : 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
