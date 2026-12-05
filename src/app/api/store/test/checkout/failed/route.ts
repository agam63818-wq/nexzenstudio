import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { fetchRazorpayPayment, markFailedPayment } from '@/lib/store/commerce';
import { sha256Hex } from '@/lib/store/security';
import { requireTestBuyerOrResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const access = await requireTestBuyerOrResponse();
  if ('response' in access) return access.response;

  try {
    const body = (await request.json()) as { localOrderId?: string; razorpay_order_id?: string; razorpay_payment_id?: string };
    const localOrderId = String(body.localOrderId ?? '');
    const providerOrderId = String(body.razorpay_order_id ?? '');
    const providerPaymentId = String(body.razorpay_payment_id ?? '');
    if (!localOrderId || !providerOrderId || !providerPaymentId) return NextResponse.json({ error: 'Incomplete Test failed-payment payload.' }, { status: 400 });

    const admin = createTestAdminClient();
    const { data: order, error: orderError } = await admin
      .from('store_orders')
      .select('id,customer_id,provider_order_id,status')
      .eq('id', localOrderId)
      .eq('customer_id', access.buyer.testCustomerId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.provider_order_id !== providerOrderId) return NextResponse.json({ error: 'Test payment order does not match the local order.' }, { status: 409 });
    if (!['pending', 'failed'].includes(order.status)) return NextResponse.json({ ok: true, ignored: true });

    const payment = await fetchRazorpayPayment(providerPaymentId);
    if (payment.order_id !== providerOrderId || payment.status !== 'failed' || !Number.isInteger(Number(payment.amount)) || Number(payment.amount) <= 0) {
      return NextResponse.json({ error: 'Razorpay Test has not confirmed a failed payment for this order.' }, { status: 409 });
    }
    const result = await markFailedPayment({
      providerOrderId,
      providerPaymentId,
      providerEventId: `test-client-failed:${providerPaymentId}`,
      rawBodySha256: sha256Hex(`${localOrderId}:${providerOrderId}:${providerPaymentId}:test-failed`),
      amountPaise: Number(payment.amount),
      currency: payment.currency,
    }, access.buyer.context);
    return NextResponse.json({ ok: true, duplicate: result.duplicate }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Test client-reported failed payment was not recorded:', error);
    return NextResponse.json({ error: 'Test failed payment will be reconciled from the signed Test webhook.' }, { status: 202 });
  }
}
