import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchRazorpayPayment, markFailedPayment } from '@/lib/store/commerce';
import { sha256Hex } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  if (isTestCheckoutConfigured()) return storeDisabledResponse();
  try {
    const body = (await request.json()) as { localOrderId?: string; razorpay_order_id?: string; razorpay_payment_id?: string };
    const localOrderId = String(body.localOrderId ?? '');
    const providerOrderId = String(body.razorpay_order_id ?? '');
    const providerPaymentId = String(body.razorpay_payment_id ?? '');
    if (!localOrderId || !providerOrderId || !providerPaymentId) return NextResponse.json({ error: 'Incomplete failed-payment payload.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: order, error: orderError } = await admin.from('store_orders').select('id,provider_order_id,status').eq('id', localOrderId).maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.provider_order_id !== providerOrderId) return NextResponse.json({ error: 'Payment order does not match the local order.' }, { status: 409 });
    if (!['pending', 'failed'].includes(order.status)) return NextResponse.json({ ok: true, ignored: true });

    const payment = await fetchRazorpayPayment(providerPaymentId);
    if (payment.order_id !== providerOrderId || payment.status !== 'failed' || !Number.isInteger(Number(payment.amount)) || Number(payment.amount) <= 0) {
      return NextResponse.json({ error: 'Provider has not confirmed a failed payment for this order.' }, { status: 409 });
    }
    const result = await markFailedPayment({
      providerOrderId,
      providerPaymentId,
      providerEventId: `client-failed:${providerPaymentId}`,
      rawBodySha256: sha256Hex(`${localOrderId}:${providerOrderId}:${providerPaymentId}:failed`),
      amountPaise: Number(payment.amount),
      currency: payment.currency,
    });
    return NextResponse.json({ ok: true, duplicate: result.duplicate });
  } catch (error) {
    console.warn('Client-reported failed payment was not recorded:', error);
    return NextResponse.json({ error: `Failed payment will be reconciled from the provider webhook. Contact ${OFFICIAL_SUPPORT_EMAIL} if money was deducted.` }, { status: 202 });
  }
}
