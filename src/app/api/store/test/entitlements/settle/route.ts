import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { fetchRazorpayPayment, getRazorpayConfig, settleCapturedPayment } from '@/lib/store/commerce';
import { hmacSha256Hex, safeEqualHex } from '@/lib/store/security';
import { requireTestBuyerOrResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

/** Explicit Test-only settlement boundary: verified payment -> Test entitlements/access. */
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
    const providerOrderId = String(body.razorpay_order_id ?? '');
    const paymentId = String(body.razorpay_payment_id ?? '');
    const signature = String(body.razorpay_signature ?? '');
    if (!localOrderId || !providerOrderId || !paymentId || !signature) return NextResponse.json({ error: 'Incomplete Test entitlement settlement payload.' }, { status: 400 });

    const admin = createTestAdminClient();
    const { data: order, error: orderError } = await admin
      .from('store_orders')
      .select('id,customer_id,provider_order_id,total_paise,currency')
      .eq('id', localOrderId)
      .eq('customer_id', access.buyer.testCustomerId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.provider_order_id !== providerOrderId) return NextResponse.json({ error: 'Test settlement order does not match the authorized Test customer.' }, { status: 409 });

    const { keySecret } = getRazorpayConfig();
    if (!safeEqualHex(hmacSha256Hex(keySecret, `${providerOrderId}|${paymentId}`), signature)) return NextResponse.json({ error: 'Invalid Test settlement signature.' }, { status: 400 });
    const payment = await fetchRazorpayPayment(paymentId);
    if (payment.order_id !== providerOrderId || payment.status !== 'captured' || Number(payment.amount) !== Number(order.total_paise) || payment.currency !== order.currency) {
      return NextResponse.json({ error: 'Captured Test payment does not match the authorized order.' }, { status: 409 });
    }

    const result = await settleCapturedPayment({
      localOrderId,
      providerOrderId,
      providerPaymentId: paymentId,
      providerEventId: `test-entitlement-settle:${paymentId}`,
      amountPaise: Number(payment.amount),
      currency: payment.currency,
      signatureVerified: true,
    }, access.buyer.context);
    return NextResponse.json({ ok: true, entitlementSettlement: 'test-only', orderId: result.orderId, duplicate: result.duplicate });
  } catch (error) {
    console.error('Test entitlement settlement failed:', error);
    return NextResponse.json({ error: 'Test entitlement settlement failed.' }, { status: 400 });
  }
}
