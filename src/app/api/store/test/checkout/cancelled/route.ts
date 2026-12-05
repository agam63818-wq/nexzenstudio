import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { markCancelledCheckout } from '@/lib/store/commerce';
import { sha256Hex } from '@/lib/store/security';
import { requireTestBuyerOrResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const access = await requireTestBuyerOrResponse();
  if ('response' in access) return access.response;

  try {
    const body = (await request.json()) as { localOrderId?: string; razorpay_order_id?: string };
    const localOrderId = String(body.localOrderId ?? '');
    const providerOrderId = String(body.razorpay_order_id ?? '');
    if (!localOrderId || !providerOrderId) return NextResponse.json({ error: 'Incomplete cancelled Test checkout payload.' }, { status: 400 });

    const admin = createTestAdminClient();
    const { data: order, error: orderError } = await admin
      .from('store_orders')
      .select('id,customer_id,provider_order_id,status')
      .eq('id', localOrderId)
      .eq('customer_id', access.buyer.testCustomerId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.provider_order_id !== providerOrderId) return NextResponse.json({ error: 'Test checkout order does not match the local order.' }, { status: 409 });
    if (['paid', 'partially_refunded', 'refunded'].includes(order.status)) return NextResponse.json({ ok: true, ignored: true });

    const result = await markCancelledCheckout({
      providerOrderId,
      providerEventId: `test-client-cancelled:${localOrderId}`,
      rawBodySha256: sha256Hex(`${localOrderId}:${providerOrderId}:test-cancelled`),
    }, access.buyer.context);
    return NextResponse.json({ ok: true, cancelled: result.cancelled, duplicate: result.duplicate }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Test cancelled checkout was not recorded:', error);
    return NextResponse.json({ error: 'Test checkout cancellation will be reconciled by operations.' }, { status: 202 });
  }
}
