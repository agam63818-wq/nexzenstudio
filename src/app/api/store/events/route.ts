import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { hashOpaqueToken } from '@/lib/store/security';
import { recordStoreAnalyticsEvent, type StoreAnalyticsEventType } from '@/lib/store/analytics';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';

export const runtime = 'nodejs';

const EVENT_TYPES = new Set<StoreAnalyticsEventType>(['product_view', 'sales_page_view', 'checkout_start']);

function visitorHash(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const agent = request.headers.get('user-agent') ?? 'unknown';
  return createHash('sha256').update(`store-event:${forwarded}:${agent}`).digest('hex');
}

export async function POST(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  if (isTestCheckoutConfigured()) return storeDisabledResponse();
  try {
    const body = (await request.json()) as { eventType?: string; productSlug?: string; pageSlug?: string };
    const eventType = body.eventType as StoreAnalyticsEventType;
    if (!EVENT_TYPES.has(eventType)) return NextResponse.json({ ok: false }, { status: 400 });
    const admin = createAdminClient();
    const requestVisitorHash = visitorHash(request);
    const { data: rateAllowed, error: rateError } = await admin.rpc('store_consume_guest_claim_rate_limit', {
      p_key_hash: hashOpaqueToken(`analytics:${requestVisitorHash}`),
      p_limit: 60,
      p_window_seconds: 300,
    });
    if (rateError || rateAllowed !== true) return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    let productId: string | null = null;
    let pageId: string | null = null;

    if (body.productSlug) {
      const slug = String(body.productSlug).trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return NextResponse.json({ ok: false }, { status: 400 });
      const { data: product } = await admin.from('store_products').select('id').eq('slug', slug).eq('status', 'published').maybeSingle();
      productId = product?.id ?? null;
    }
    if (body.pageSlug) {
      const slug = String(body.pageSlug).trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return NextResponse.json({ ok: false }, { status: 400 });
      const { data: page } = await admin.from('store_sales_pages').select('id').eq('slug', slug).eq('status', 'published').maybeSingle();
      pageId = page?.id ?? null;
    }
    if (eventType === 'product_view' && !productId) return NextResponse.json({ ok: true }, { status: 202 });
    if (eventType === 'sales_page_view' && !pageId) return NextResponse.json({ ok: true }, { status: 202 });

    await recordStoreAnalyticsEvent({ eventType, visitorHash: requestVisitorHash, productId, pageId });
    return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    // Analytics must never turn a product page or checkout into a failure path.
    console.warn('Store analytics event was not recorded:', error instanceof Error ? error.message : error);
    return new NextResponse(null, { status: 204 });
  }
}
