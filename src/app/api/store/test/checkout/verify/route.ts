import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { fetchRazorpayPayment, getRazorpayConfig, settleCapturedPayment } from '@/lib/store/commerce';
import { hmacSha256Hex, safeEqualHex } from '@/lib/store/security';
import { requireTestBuyerOrResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const access = await requireTestBuyerOrResponse();
  if ('response' in access) return access.response;

  try {
    const body = (await request.json()) as {
      localOrderId?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };
    const localOrderId = String(body.localOrderId ?? '');
    const submittedProviderOrderId = String(body.razorpay_order_id ?? '');
    const paymentId = String(body.razorpay_payment_id ?? '');
    const signature = String(body.razorpay_signature ?? '');
    if (!localOrderId || !submittedProviderOrderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Incomplete Test Mode payment verification payload.' }, { status: 400 });
    }

    const admin = createTestAdminClient();
    const { data: localOrder, error: localOrderError } = await admin
      .from('store_orders')
      .select('id,customer_id,provider_order_id,total_paise,currency')
      .eq('id', localOrderId)
      .eq('customer_id', access.buyer.testCustomerId)
      .maybeSingle();
    if (localOrderError) throw localOrderError;
    if (!localOrder?.provider_order_id || localOrder.provider_order_id !== submittedProviderOrderId) {
      return NextResponse.json({ error: 'Test payment order does not match the original server-created order.' }, { status: 409 });
    }

    const { keySecret: secret } = getRazorpayConfig();
    const expected = hmacSha256Hex(secret, `${localOrder.provider_order_id}|${paymentId}`);
    if (!safeEqualHex(expected, signature)) return NextResponse.json({ error: 'Invalid Test Mode payment signature.' }, { status: 400 });

    const payment = await fetchRazorpayPayment(paymentId);
    if (payment.order_id !== localOrder.provider_order_id || payment.status !== 'captured') {
      return NextResponse.json({ error: 'Test payment is not captured for this order.' }, { status: 409 });
    }
    if (Number(payment.amount) !== Number(localOrder.total_paise) || payment.currency !== localOrder.currency) {
      return NextResponse.json({ error: 'Captured Test payment amount or currency does not match the original order.' }, { status: 409 });
    }

    const result = await settleCapturedPayment({
      localOrderId,
      providerOrderId: localOrder.provider_order_id,
      providerPaymentId: paymentId,
      providerEventId: `test-checkout:${paymentId}`,
      amountPaise: Number(payment.amount),
      currency: payment.currency,
      signatureVerified: true,
    }, access.buyer.context);
    return NextResponse.json({ ok: true, localOrderId: result.orderId, duplicate: result.duplicate }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Test Mode payment verification failed:', error);
    return NextResponse.json({ error: 'Test payment verification failed.' }, { status: 400 });
  }
}
