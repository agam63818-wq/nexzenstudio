import { NextResponse } from 'next/server';
import { requireTestCatalogAdmin, revalidateStore } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { verifyAssetUploadIntent } from '@/lib/store/asset-upload-intent';
import { EXTENSIONS, MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { testStoreDisabledResponse } from '@/lib/store/test-commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isTestCheckoutConfigured()) return testStoreDisabledResponse();
  let cleanupUploadedObject: (() => Promise<unknown>) | null = null;
  try {
    const { adminClient: admin } = await requireTestCatalogAdmin();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const secret = process.env.STORE_TEST_SUPABASE_SERVICE_ROLE_KEY;
    const intent = verifyAssetUploadIntent(body?.upload_intent, secret);
    if (!intent || intent.expiresAt <= Date.now()) return NextResponse.json({ error: 'The Test private upload intent is invalid or expired.' }, { status: 400 });
    if (intent.bucket !== PRIVATE_BUCKET || !isManagedProductPath(intent.path, intent.productId, 'private') || !PRIVATE_MIME.has(intent.mimeType) || !Number.isInteger(intent.sizeBytes) || intent.sizeBytes < 1 || intent.sizeBytes > MAX_PRIVATE_DELIVERY_BYTES || !intent.path.endsWith(`.${EXTENSIONS[intent.mimeType]}`)) return NextResponse.json({ error: 'The Test private upload intent is invalid.' }, { status: 400 });

    const { data: product, error: productError } = await admin.from('store_products').select('id,slug,status,price_paise,currency').eq('id', intent.productId).maybeSingle();
    if (productError) throw productError;
    if (!product || product.slug !== 'kaggle-free-tpu-setup-guide' || product.status !== 'published' || Number(product.price_paise) !== 6000 || product.currency !== 'INR') return NextResponse.json({ error: 'Test private delivery is restricted to the published ₹60 Kaggle guide.' }, { status: 400 });

    const { data: deliveryItem, error: deliveryError } = await admin.from('store_product_delivery_items').select('id,product_id,item_type,access_mode,object_path').eq('id', intent.deliveryItemId).eq('product_id', product.id).maybeSingle();
    if (deliveryError) throw deliveryError;
    if (!deliveryItem || deliveryItem.item_type !== 'file' || deliveryItem.access_mode !== 'buyer_only') return NextResponse.json({ error: 'The Test delivery item is no longer a buyer-only file owned by the Kaggle guide.' }, { status: 400 });

    const { data: objectInfo, error: objectInfoError } = await admin.storage.from(PRIVATE_BUCKET).info(intent.path);
    cleanupUploadedObject = () => admin.storage.from(PRIVATE_BUCKET).remove([intent.path]);
    if (objectInfoError || !objectInfo) throw new Error('The Test uploaded private object could not be found.');
    const actualSize = Number(objectInfo.size);
    const actualMime = String(objectInfo.contentType ?? '').trim().toLowerCase();
    if (!Number.isInteger(actualSize) || actualSize < 1 || actualSize > MAX_PRIVATE_DELIVERY_BYTES || actualSize !== intent.sizeBytes || actualMime !== intent.mimeType) {
      await cleanupUploadedObject().catch(() => undefined);
      cleanupUploadedObject = null;
      return NextResponse.json({ error: 'The Test object failed private MIME or size verification.' }, { status: 400 });
    }

    const { data: updatedItem, error: updateError } = await admin.from('store_product_delivery_items').update({ object_path: intent.path, mime_type: actualMime, size_bytes: actualSize }).eq('id', deliveryItem.id).eq('product_id', product.id).eq('access_mode', 'buyer_only').eq('item_type', 'file').select('id,object_path,mime_type,size_bytes').maybeSingle();
    if (updateError) throw updateError;
    if (!updatedItem) throw new Error('The Test delivery item changed before the upload could be recorded.');
    cleanupUploadedObject = null;

    const previousPath = deliveryItem.object_path;
    if (previousPath && previousPath !== intent.path && isManagedProductPath(previousPath, product.id, 'private')) await admin.storage.from(PRIVATE_BUCKET).remove([previousPath]).catch((error) => console.warn('Previous Test private asset could not be removed:', error));
    revalidateStore();
    return NextResponse.json({ ok: true, bucket: PRIVATE_BUCKET, path: intent.path, mime_type: actualMime, size_bytes: actualSize, delivery_item_id: updatedItem.id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (cleanupUploadedObject) await cleanupUploadedObject().catch(() => undefined);
    console.error('Test private upload completion failed:', error);
    return NextResponse.json({ error: 'The Test private upload could not be verified or recorded.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
