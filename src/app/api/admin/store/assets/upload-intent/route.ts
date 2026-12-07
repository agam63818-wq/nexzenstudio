import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { isStoreCatalogAdminEnabled, storeCatalogAdminDisabledResponse } from '@/lib/store/feature';
import { createAssetUploadIntent } from '@/lib/store/asset-upload-intent';
import { EXTENSIONS, MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreCatalogAdminEnabled()) return storeCatalogAdminDisabledResponse();
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const productId = typeof body?.product_id === 'string' ? body.product_id.trim() : '';
    const deliveryItemId = typeof body?.delivery_item_id === 'string' ? body.delivery_item_id.trim() : '';
    const mimeType = typeof body?.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
    const sizeBytes = Number(body?.size_bytes);

    if (!productId || !Number.isInteger(sizeBytes) || sizeBytes < 1) {
      return NextResponse.json({ error: 'A product and valid file size are required.' }, { status: 400 });
    }
    if (!PRIVATE_MIME.has(mimeType) || sizeBytes > MAX_PRIVATE_DELIVERY_BYTES) {
      return NextResponse.json({ error: 'File type or size is not allowed.' }, { status: 400 });
    }

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug')
      .eq('id', productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

    if (deliveryItemId) {
      const { data: deliveryItem, error: deliveryError } = await admin
        .from('store_product_delivery_items')
        .select('id,product_id,item_type,access_mode')
        .eq('id', deliveryItemId)
        .eq('product_id', product.id)
        .maybeSingle();
      if (deliveryError) throw deliveryError;
      if (!deliveryItem || deliveryItem.item_type !== 'file' || deliveryItem.access_mode !== 'buyer_only') {
        return NextResponse.json({ error: 'The delivery item must be a buyer-only file owned by this product.' }, { status: 400 });
      }
    }

    const configuredPrivateBucket = process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET;
    if (configuredPrivateBucket !== PRIVATE_BUCKET) throw new Error('Private uploads must target the existing store-private bucket.');

    const path = `products/${product.id}/private/${randomUUID()}.${EXTENSIONS[mimeType]}`;
    if (!isManagedProductPath(path, product.id, 'private')) throw new Error('Private upload path is outside the managed product prefix.');
    const { data: signedUpload, error: signedUploadError } = await admin
      .storage
      .from(PRIVATE_BUCKET)
      .createSignedUploadUrl(path, { upsert: false });
    if (signedUploadError || !signedUpload) throw signedUploadError ?? new Error('A signed upload URL could not be created.');

    const expiresAt = Date.now() + 15 * 60 * 1000;
    const uploadIntent = createAssetUploadIntent({
      bucket: PRIVATE_BUCKET,
      productId: product.id,
      deliveryItemId,
      path,
      mimeType,
      sizeBytes,
      expiresAt,
      nonce: randomUUID(),
    });

    return NextResponse.json({
      ok: true,
      bucket: PRIVATE_BUCKET,
      path: signedUpload.path,
      signed_url: signedUpload.signedUrl,
      token: signedUpload.token,
      upload_intent: uploadIntent,
      expires_at: expiresAt,
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Store private upload intent failed:', error);
    return NextResponse.json({ error: 'A private upload could not be prepared. Check the file policy and configured storage.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
