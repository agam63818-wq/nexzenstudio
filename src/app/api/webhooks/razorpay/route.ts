import { NextResponse } from 'next/server';
import { getRazorpayConfig, markFailedPayment, revokeEntitlementsForRefund, settleCapturedPayment } from '@/lib/store/commerce';
import { hmacSha256Hex, safeEqualHex, sha256Hex } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  // Keep the kill switch first: disabled environments do not even read or
  // process a webhook body. Once explicitly enabled, apply the exact same
  // mode/key/environment validation used by checkout and return a useful
  // configuration error rather than accepting a mismatched webhook.
  if (process.env.STORE_ENABLED !== 'true') return storeDisabledResponse();
  try {
    const config = getRazorpayConfig();
    if (config.mode !== 'live') throw new Error('Razorpay webhook processing requires RAZORPAY_MODE=live.');
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Razorpay mode and key configuration is invalid.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!isStoreEnabled()) return storeDisabledResponse();

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const eventId = request.headers.get('x-razorpay-event-id') ?? `body:${sha256Hex(rawBody)}`;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret || !signature || !safeEqualHex(hmacSha256Hex(webhookSecret, rawBody), signature)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string } };
        refund?: { entity?: { id?: string; payment_id?: string; amount?: number } };
      };
    };

    if (payload.event === 'payment.failed') {
      const entity = payload.payload?.payment?.entity;
      if (!entity?.id || !entity.order_id || !entity.amount || !entity.currency) {
        return NextResponse.json({ error: 'Incomplete failed-payment payload.' }, { status: 400 });
      }
      const result = await markFailedPayment({
        providerOrderId: entity.order_id,
        providerPaymentId: entity.id,
        providerEventId: eventId,
        rawBodySha256: sha256Hex(rawBody),
        amountPaise: Number(entity.amount),
        currency: entity.currency,
      });
      return NextResponse.json({ ok: true, duplicate: result.duplicate });
    }

    if (payload.event === 'payment.captured') {
      const entity = payload.payload?.payment?.entity;
      if (!entity?.id || !entity.order_id || !entity.amount || !entity.currency) {
        return NextResponse.json({ error: 'Incomplete captured-payment payload.' }, { status: 400 });
      }

      const result = await settleCapturedPayment({
        providerOrderId: entity.order_id,
        providerPaymentId: entity.id,
        providerEventId: eventId,
        rawBodySha256: sha256Hex(rawBody),
        amountPaise: Number(entity.amount),
        currency: entity.currency,
        signatureVerified: true,
      });
      return NextResponse.json({ ok: true, duplicate: result.duplicate });
    }

    if (payload.event === 'refund.created' || payload.event === 'refund.processed' || payload.event === 'refund.failed') {
      const refund = payload.payload?.refund?.entity;
      if (!refund?.id || !refund.payment_id || !refund.amount) {
        return NextResponse.json({ error: 'Incomplete refund payload.' }, { status: 400 });
      }
      const result = await revokeEntitlementsForRefund({
        providerPaymentId: refund.payment_id,
        refundReference: refund.id,
        refundAmountPaise: Number(refund.amount),
        status: payload.event === 'refund.processed' ? 'processed' : payload.event === 'refund.failed' ? 'failed' : 'created',
      });
      return NextResponse.json({ ok: true, status: result.status, revoked: result.revoked, duplicate: result.duplicate, partial: result.partial });
    }

    // Acknowledge unrelated verified Razorpay events without mutating commerce state.
    return NextResponse.json({ ok: true, ignored: payload.event ?? 'unknown' });
  } catch (error) {
    console.error('Razorpay webhook processing failed:', error);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
