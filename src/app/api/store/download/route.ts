import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getGuestCustomerFromSession } from '@/lib/store/guest';
import { recordStoreAnalyticsEvent } from '@/lib/store/analytics';
import { sha256Hex } from '@/lib/store/security';
import { isStoreEnabled, storeDisabledResponse } from '@/lib/store/feature';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { PRIVATE_BUCKET } from '@/lib/store/asset-policy';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  if (!isStoreEnabled()) return storeDisabledResponse();
  if (isTestCheckoutConfigured()) return storeDisabledResponse();
  const itemId = new URL(request.url).searchParams.get('item');
  if (!itemId) return NextResponse.json({ error: 'Missing delivery item.' }, { status: 400 });

  try {
    const authClient = await createClient();
    const { data: userData } = await authClient.auth.getUser();
    const admin = createAdminClient();
    let customerId: string | null = null;

    if (userData.user) {
      const { data: customer } = await admin
        .from('store_customers')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle();
      customerId = customer?.id ?? null;
    } else {
      customerId = (await getGuestCustomerFromSession())?.id ?? null;
    }

    if (!customerId) return NextResponse.json({ error: 'Purchase access is required.' }, { status: 401 });

    const { data: item, error: itemError } = await admin
      .from('store_product_delivery_items')
      .select('id,product_id,object_path,access_mode,item_type,external_url,text_content,title')
      .eq('id', itemId)
      .eq('access_mode', 'buyer_only')
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) return NextResponse.json({ error: 'Delivery item not found.' }, { status: 404 });

    const [{ data: access, error: accessError }, { data: entitlement, error: entitlementError }] = await Promise.all([
      admin.from('store_product_access').select('id').eq('customer_id', customerId).eq('product_id', item.product_id).eq('status', 'active').maybeSingle(),
      admin.from('store_entitlements').select('id').eq('customer_id', customerId).eq('product_id', item.product_id).eq('status', 'active').maybeSingle(),
    ]);
    if (accessError) throw accessError;
    if (entitlementError) throw entitlementError;
    if (!access || !entitlement) return NextResponse.json({ error: 'Purchase access is required.' }, { status: 403 });
    void recordStoreAnalyticsEvent({
      eventType: 'delivery_download',
      visitorHash: sha256Hex(`delivery:${customerId}:${item.id}`),
      productId: item.product_id,
    }).catch((analyticsError) => console.warn('Delivery analytics event was not recorded:', analyticsError));

    if (item.item_type === 'link' || item.item_type === 'embed') {
      if (!item.external_url) return NextResponse.json({ error: 'This delivery link is not configured.' }, { status: 404 });
      return NextResponse.redirect(item.external_url, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (item.item_type === 'text') {
      return NextResponse.json({ title: item.title, content: item.text_content ?? '' }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (!item.object_path) return NextResponse.json({ error: 'This delivery item is not downloadable.' }, { status: 404 });
    if (!item.object_path.startsWith(`products/${item.product_id}/private/`) || item.object_path.includes('..') || item.object_path.startsWith('/')) {
      throw new Error('Private delivery path is misconfigured.');
    }

    const privateBucket = process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET;
    if (privateBucket !== PRIVATE_BUCKET) throw new Error('Private storage is misconfigured.');
    const { data: signed, error: signedError } = await admin.storage
      .from(privateBucket)
      .createSignedUrl(item.object_path, 300);
    if (signedError || !signed?.signedUrl) throw signedError ?? new Error('Unable to create download URL.');

    return NextResponse.redirect(signed.signedUrl, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Protected store download failed:', error);
    return NextResponse.json({ error: 'Unable to create a protected download.' }, { status: 500 });
  }
}
