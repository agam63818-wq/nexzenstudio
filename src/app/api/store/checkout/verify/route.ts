import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createVerifiedGuestSession, GUEST_SESSION_COOKIE } from '@/lib/store/guest';
import { guestSessionTtlSeconds, hmacSha256Hex, safeEqualHex } from '@/lib/store/security';
import { fetchRazorpayPayment, getRazorpayConfig, settleCapturedPayment } from '@/lib/store/commerce';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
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
      return NextResponse.json({ error: 'Incomplete payment verification payload.' }, { status: 400 });
    }

    // Never trust the provider order ID supplied by the browser as the source
    // of truth. Resolve the original server-created order first, then compare
    // the browser value and sign the server-stored provider order ID.
    const admin = createAdminClient();
    const { data: localOrder, error: localOrderError } = await admin
      .from('store_orders')
      .select('id,customer_id,provider_order_id,total_paise,currency')
      .eq('id', localOrderId)
      .maybeSingle();
    if (localOrderError) throw localOrderError;
    if (!localOrder?.provider_order_id || localOrder.provider_order_id !== submittedProviderOrderId) {
      return NextResponse.json({ error: 'Payment order does not match the original server-created order.' }, { status: 409 });
    }

    const { keySecret: secret } = getRazorpayConfig();
    const originalProviderOrderId = localOrder.provider_order_id;
    const expected = hmacSha256Hex(secret, `${originalProviderOrderId}|${paymentId}`);
    if (!safeEqualHex(expected, signature)) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    const payment = await fetchRazorpayPayment(paymentId);
    if (payment.id !== paymentId || payment.order_id !== originalProviderOrderId || payment.status !== 'captured') {
      return NextResponse.json({ error: 'Payment is not captured for this order.' }, { status: 409 });
    }
    if (Number(payment.amount) !== Number(localOrder.total_paise) || payment.currency !== localOrder.currency) {
      return NextResponse.json({ error: 'Captured payment amount or currency does not match the original order.' }, { status: 409 });
    }

    const result = await settleCapturedPayment({
      localOrderId,
      providerOrderId: originalProviderOrderId,
      providerPaymentId: paymentId,
      providerEventId: `checkout:${paymentId}`,
      amountPaise: Number(payment.amount),
      currency: payment.currency,
      signatureVerified: true,
    });

    const response = NextResponse.json({ ok: true, localOrderId: result.orderId, duplicate: result.duplicate });
    try {
      const rawGuestSession = await createVerifiedGuestSession(localOrder.customer_id);
      if (rawGuestSession) {
        response.cookies.set(GUEST_SESSION_COOKIE, rawGuestSession, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: guestSessionTtlSeconds(),
        });
      }
    } catch (sessionError) {
      // Payment settlement is already complete. The email claim flow remains
      // available if the immediate guest session cannot be issued.
      console.warn('Immediate guest library session was not created:', sessionError instanceof Error ? sessionError.message : 'unknown error');
    }
    return response;
  } catch (error) {
    console.error('Razorpay payment verification failed:', error);
    return NextResponse.json({ error: `Payment verification failed. Please contact ${OFFICIAL_SUPPORT_EMAIL} if money was deducted.` }, { status: 400 });
  }
}
