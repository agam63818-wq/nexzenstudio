import { NextResponse } from 'next/server';
import { requireCatalogAdmin, revalidateStore } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { isStoreCatalogAdminEnabled, storeCatalogAdminDisabledResponse } from '@/lib/store/feature';
import { verifyAssetUploadIntent } from '@/lib/store/asset-upload-intent';
import { EXTENSIONS, MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreCatalogAdminEnabled()) return storeCatalogAdminDisabledResponse();
  let cleanupUploadedObject: (() => Promise<unknown>) | null = null;
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const intent = verifyAssetUploadIntent(body?.upload_intent);
    if (!intent || intent.expiresAt <= Date.now()) return NextResponse.json({ error: 'The private upload intent is invalid or expired.' }, { status: 400 });
    if (
      intent.bucket !== PRIVATE_BUCKET ||
      !isManagedProductPath(intent.path, intent.productId, 'private') ||
      !PRIVATE_MIME.has(intent.mimeType) ||
      !Number.isInteger(intent.sizeBytes) ||
      intent.sizeBytes < 1 ||
      intent.sizeBytes > MAX_PRIVATE_DELIVERY_BYTES ||
      !intent.path.endsWith(`.${EXTENSIONS[intent.mimeType]}`)
    ) return NextResponse.json({ error: 'The private upload intent is invalid.' }, { status: 400 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id')
      .eq('id', intent.productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

    const { data: deliveryItem, error: deliveryError } = await admin
      .from('store_product_delivery_items')
      .select('id,product_id,item_type,access_mode,object_path')
      .eq('id', intent.deliveryItemId)
      .eq('product_id', product.id)
      .maybeSingle();
    if (deliveryError) throw deliveryError;
    if (!deliveryItem || deliveryItem.item_type !== 'file' || deliveryItem.access_mode !== 'buyer_only') {
      return NextResponse.json({ error: 'The delivery item is no longer a buyer-only file owned by this product.' }, { status: 400 });
    }

    const { data: objectInfo, error: objectInfoError } = await admin.storage.from(PRIVATE_BUCKET).info(intent.path);
    cleanupUploadedObject = () => admin.storage.from(PRIVATE_BUCKET).remove([intent.path]);
    if (objectInfoError || !objectInfo) throw new Error('The uploaded private object could not be found.');

    const actualSize = Number(objectInfo.size);
    const actualMime = String(objectInfo.contentType ?? '').trim().toLowerCase();
    if (!Number.isInteger(actualSize) || actualSize < 1 || actualSize > MAX_PRIVATE_DELIVERY_BYTES || actualSize !== intent.sizeBytes || actualMime !== intent.mimeType) {
      await cleanupUploadedObject().catch(() => undefined);
      cleanupUploadedObject = null;
      return NextResponse.json({ error: 'The uploaded object failed the private MIME or size verification.' }, { status: 400 });
    }

    const { data: updatedItem, error: updateError } = await admin
      .from('store_product_delivery_items')
      .update({ object_path: intent.path, mime_type: actualMime, size_bytes: actualSize })
      .eq('id', deliveryItem.id)
      .eq('product_id', product.id)
      .eq('access_mode', 'buyer_only')
      .eq('item_type', 'file')
      .select('id,object_path,mime_type,size_bytes')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updatedItem) throw new Error('The delivery item changed before the upload could be recorded.');

    cleanupUploadedObject = null;
    const previousPath = deliveryItem.object_path;
    if (previousPath && previousPath !== intent.path) {
      if (isManagedProductPath(previousPath, product.id, 'private')) {
        await admin.storage.from(PRIVATE_BUCKET).remove([previousPath]).catch((error) => {
          console.warn('Previous private Store asset could not be removed:', error);
        });
      } else {
        console.warn('Previous private Store asset path was outside the managed product prefix; it was not deleted.');
      }
    }

    revalidateStore();
    return NextResponse.json({
      ok: true,
      bucket: PRIVATE_BUCKET,
      path: intent.path,
      mime_type: actualMime,
      size_bytes: actualSize,
      delivery_item_id: updatedItem.id,
    }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (cleanupUploadedObject) await cleanupUploadedObject().catch(() => undefined);
    console.error('Store private upload completion failed:', error);
    return NextResponse.json({ error: 'The private upload could not be verified or recorded.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
