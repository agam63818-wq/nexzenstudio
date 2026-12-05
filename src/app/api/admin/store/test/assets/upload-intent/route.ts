import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireTestCatalogAdmin } from '@/lib/store/admin';
import { createAssetUploadIntent } from '@/lib/store/asset-upload-intent';
import { EXTENSIONS, MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import { isManagedProductPath } from '@/lib/store/rules';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { testStoreDisabledResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestCheckoutConfigured()) return testStoreDisabledResponse();
  try {
    const { adminClient: admin } = await requireTestCatalogAdmin();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const productId = typeof body?.product_id === 'string' ? body.product_id.trim() : '';
    const deliveryItemId = typeof body?.delivery_item_id === 'string' ? body.delivery_item_id.trim() : '';
    const mimeType = typeof body?.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
    const sizeBytes = Number(body?.size_bytes);
    if (!productId || !deliveryItemId || !Number.isInteger(sizeBytes) || sizeBytes < 1) return NextResponse.json({ error: 'A Test product, buyer-only delivery item and valid file size are required.' }, { status: 400 });
    if (!PRIVATE_MIME.has(mimeType) || sizeBytes > MAX_PRIVATE_DELIVERY_BYTES) return NextResponse.json({ error: 'Test file type or size is not allowed.' }, { status: 400 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug,status,price_paise,currency')
      .eq('id', productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product || product.slug !== 'kaggle-free-tpu-setup-guide' || product.status !== 'published' || Number(product.price_paise) !== 6000 || product.currency !== 'INR') return NextResponse.json({ error: 'Test private delivery is restricted to the published ₹60 Kaggle guide.' }, { status: 400 });

    const { data: deliveryItem, error: deliveryError } = await admin
      .from('store_product_delivery_items')
      .select('id,product_id,item_type,access_mode')
      .eq('id', deliveryItemId)
      .eq('product_id', product.id)
      .maybeSingle();
    if (deliveryError) throw deliveryError;
    if (!deliveryItem || deliveryItem.item_type !== 'file' || deliveryItem.access_mode !== 'buyer_only') return NextResponse.json({ error: 'The Test delivery item must be a buyer-only file owned by the Kaggle guide.' }, { status: 400 });

    const configuredPrivateBucket = process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET;
    if (configuredPrivateBucket !== PRIVATE_BUCKET) throw new Error('Test private uploads must target the store-private bucket.');
    const path = `products/${product.id}/private/${randomUUID()}.${EXTENSIONS[mimeType]}`;
    if (!isManagedProductPath(path, product.id, 'private')) throw new Error('Test private upload path is invalid.');
    const { data: signedUpload, error: signedUploadError } = await admin.storage.from(PRIVATE_BUCKET).createSignedUploadUrl(path, { upsert: false });
    if (signedUploadError || !signedUpload) throw signedUploadError ?? new Error('A Test signed upload URL could not be created.');

    const expiresAt = Date.now() + 15 * 60 * 1000;
    const secret = process.env.STORE_TEST_SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) throw new Error('Test Supabase server configuration is incomplete.');
    const uploadIntent = createAssetUploadIntent({ bucket: PRIVATE_BUCKET, productId: product.id, deliveryItemId: deliveryItem.id, path, mimeType, sizeBytes, expiresAt, nonce: randomUUID() }, secret);
    return NextResponse.json({ ok: true, bucket: PRIVATE_BUCKET, path: signedUpload.path, signed_url: signedUpload.signedUrl, token: signedUpload.token, upload_intent: uploadIntent, expires_at: expiresAt }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Test private upload intent failed:', error);
    return NextResponse.json({ error: 'A Test private upload could not be prepared.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
