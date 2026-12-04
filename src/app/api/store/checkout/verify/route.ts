import { NextResponse } from 'next/server';
import { fetchRazorpayPayment, getRazorpayConfig, settleCapturedPayment } from '@/lib/store/commerce';
import { hmacSha256Hex, safeEqualHex } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';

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
    const orderId = String(body.razorpay_order_id ?? '');
    const paymentId = String(body.razorpay_payment_id ?? '');
    const signature = String(body.razorpay_signature ?? '');
    const { keySecret: secret } = getRazorpayConfig();

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Incomplete payment verification payload.' }, { status: 400 });
    }

    const expected = hmacSha256Hex(secret, `${orderId}|${paymentId}`);
    if (!safeEqualHex(expected, signature)) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    const payment = await fetchRazorpayPayment(paymentId);
    if (payment.order_id !== orderId || payment.status !== 'captured') {
      return NextResponse.json({ error: 'Payment is not captured for this order.' }, { status: 409 });
    }

    const result = await settleCapturedPayment({
      localOrderId: body.localOrderId,
      providerOrderId: orderId,
      providerPaymentId: paymentId,
      providerEventId: `checkout:${paymentId}`,
      amountPaise: Number(payment.amount),
      currency: payment.currency,
      signatureVerified: true,
    });

    return NextResponse.json({ ok: true, localOrderId: result.orderId, duplicate: result.duplicate });
  } catch (error) {
    console.error('Razorpay payment verification failed:', error);
    return NextResponse.json({ error: 'Payment verification failed. Please contact support if money was deducted.' }, { status: 400 });
  }
}
