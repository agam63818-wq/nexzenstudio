import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { getRazorpayConfig, markFailedPayment, revokeEntitlementsForRefund, settleCapturedPayment } from '@/lib/store/commerce';
import { hmacSha256Hex, safeEqualHex, sha256Hex } from '@/lib/store/security';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { testStoreDisabledResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  // A provider webhook has no browser Auth session; its equivalent request
  // authorization is the Test-only Razorpay HMAC plus the isolated config.
  // User-facing Test routes use requireTestBuyerOrResponse instead.
  if (!isTestCheckoutConfigured()) return testStoreDisabledResponse();
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const eventId = request.headers.get('x-razorpay-event-id') ?? `test-body:${sha256Hex(rawBody)}`;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    getRazorpayConfig();
  } catch {
    return NextResponse.json({ error: 'Razorpay Test Mode key configuration is invalid.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!webhookSecret || !signature || !safeEqualHex(hmacSha256Hex(webhookSecret, rawBody), signature)) {
    return NextResponse.json({ error: 'Invalid Test webhook signature.' }, { status: 400 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string } };
        refund?: { entity?: { id?: string; payment_id?: string; amount?: number } };
      };
    };
    const context = { admin: createTestAdminClient(), skipAnalytics: true } as const;

    if (payload.event === 'payment.failed') {
      const entity = payload.payload?.payment?.entity;
      if (!entity?.id || !entity.order_id || !entity.amount || !entity.currency) return NextResponse.json({ error: 'Incomplete Test failed-payment payload.' }, { status: 400 });
      const result = await markFailedPayment({
        providerOrderId: entity.order_id,
        providerPaymentId: entity.id,
        providerEventId: eventId,
        rawBodySha256: sha256Hex(rawBody),
        amountPaise: Number(entity.amount),
        currency: entity.currency,
      }, context);
      return NextResponse.json({ ok: true, duplicate: result.duplicate });
    }

    if (payload.event === 'payment.captured') {
      const entity = payload.payload?.payment?.entity;
      if (!entity?.id || !entity.order_id || !entity.amount || !entity.currency) return NextResponse.json({ error: 'Incomplete Test captured-payment payload.' }, { status: 400 });
      const result = await settleCapturedPayment({
        providerOrderId: entity.order_id,
        providerPaymentId: entity.id,
        providerEventId: eventId,
        rawBodySha256: sha256Hex(rawBody),
        amountPaise: Number(entity.amount),
        currency: entity.currency,
        signatureVerified: true,
      }, context);
      return NextResponse.json({ ok: true, duplicate: result.duplicate });
    }

    if (payload.event === 'refund.created' || payload.event === 'refund.processed' || payload.event === 'refund.failed') {
      const refund = payload.payload?.refund?.entity;
      if (!refund?.id || !refund.payment_id || !refund.amount) return NextResponse.json({ error: 'Incomplete Test refund payload.' }, { status: 400 });
      const result = await revokeEntitlementsForRefund({
        providerPaymentId: refund.payment_id,
        refundReference: refund.id,
        refundAmountPaise: Number(refund.amount),
        status: payload.event === 'refund.processed' ? 'processed' : payload.event === 'refund.failed' ? 'failed' : 'created',
      }, context);
      return NextResponse.json({ ok: true, status: result.status, revoked: result.revoked, duplicate: result.duplicate, partial: result.partial });
    }

    return NextResponse.json({ ok: true, ignored: payload.event ?? 'unknown' });
  } catch (error) {
    console.error('Test Razorpay webhook processing failed:', error);
    return NextResponse.json({ error: 'Test webhook processing failed.' }, { status: 500 });
  }
}
