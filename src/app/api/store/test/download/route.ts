import { NextResponse } from 'next/server';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import { isManagedProductPath } from '@/lib/store/rules';
import { requireTestBuyerOrResponse, testDeliveryVisitorHash } from '@/lib/store/test-commerce';
import { recordStoreAnalyticsEvent } from '@/lib/store/analytics';

export const runtime = 'nodejs';

/** Test-only private delivery. No Production customer, entitlement or Storage lookup occurs here. */
export async function GET(request: Request) {
  const access = await requireTestBuyerOrResponse();
  if ('response' in access) return access.response;
  const itemId = new URL(request.url).searchParams.get('item');
  if (!itemId) return NextResponse.json({ error: 'Missing Test delivery item.' }, { status: 400 });

  try {
    const admin = createTestAdminClient();
    const { data: item, error: itemError } = await admin
      .from('store_product_delivery_items')
      .select('id,product_id,object_path,access_mode,item_type,mime_type,size_bytes,title')
      .eq('id', itemId)
      .eq('access_mode', 'buyer_only')
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item || item.item_type !== 'file') return NextResponse.json({ error: 'Test delivery item not found.' }, { status: 404 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug,status,price_paise,currency')
      .eq('id', item.product_id)
      .maybeSingle();
    if (productError) throw productError;
    if (!product || product.slug !== 'kaggle-free-tpu-setup-guide' || product.status !== 'published' || Number(product.price_paise) !== 6000 || product.currency !== 'INR') {
      return NextResponse.json({ error: 'This Test download is not an approved product.' }, { status: 404 });
    }

    const [{ data: accessRow, error: accessError }, { data: entitlement, error: entitlementError }] = await Promise.all([
      admin.from('store_product_access').select('id').eq('customer_id', access.buyer.testCustomerId).eq('product_id', item.product_id).eq('status', 'active').maybeSingle(),
      admin.from('store_entitlements').select('id').eq('customer_id', access.buyer.testCustomerId).eq('product_id', item.product_id).eq('status', 'active').maybeSingle(),
    ]);
    if (accessError) throw accessError;
    if (entitlementError) throw entitlementError;
    if (!accessRow || !entitlement) return NextResponse.json({ error: 'Active Test purchase access is required.' }, { status: 403 });

    const mimeType = String(item.mime_type ?? '').trim().toLowerCase();
    const declaredSize = Number(item.size_bytes);
    if (!item.object_path || !isManagedProductPath(item.object_path, item.product_id, 'private') || !PRIVATE_MIME.has(mimeType) || !Number.isInteger(declaredSize) || declaredSize < 1 || declaredSize > MAX_PRIVATE_DELIVERY_BYTES) {
      return NextResponse.json({ error: 'The Test private delivery record is invalid.' }, { status: 500 });
    }
    const { data: objectInfo, error: objectError } = await admin.storage.from(PRIVATE_BUCKET).info(item.object_path);
    const actualSize = Number(objectInfo?.size);
    const actualMime = String(objectInfo?.contentType ?? '').trim().toLowerCase();
    if (objectError || !objectInfo || actualSize !== declaredSize || actualMime !== mimeType) {
      return NextResponse.json({ error: 'The Test private delivery object failed verification.' }, { status: 500 });
    }

    void recordStoreAnalyticsEvent({
      eventType: 'delivery_download',
      visitorHash: testDeliveryVisitorHash(access.buyer.testCustomerId, item.id),
      productId: item.product_id,
      admin,
    }).catch((analyticsError) => console.warn('Test delivery analytics event was not recorded:', analyticsError));

    const { data: signed, error: signedError } = await admin.storage.from(PRIVATE_BUCKET).createSignedUrl(item.object_path, 300);
    if (signedError || !signed?.signedUrl) throw signedError ?? new Error('Unable to create Test download URL.');
    return NextResponse.redirect(signed.signedUrl, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Protected Test store download failed:', error);
    return NextResponse.json({ error: 'Unable to create a protected Test download.' }, { status: 500 });
  }
}
