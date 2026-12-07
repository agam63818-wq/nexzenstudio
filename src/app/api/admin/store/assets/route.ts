import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireCatalogAdmin } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { isStoreCatalogAdminEnabled, storeCatalogAdminDisabledResponse } from '@/lib/store/feature';
import { EXTENSIONS, MAX_PUBLIC_ASSET_BYTES, PUBLIC_BUCKET, PUBLIC_MIME } from '@/lib/store/asset-policy';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!isStoreCatalogAdminEnabled()) return storeCatalogAdminDisabledResponse();
  let cleanupUploadedObject: (() => Promise<unknown>) | null = null;
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const formData = await request.formData();
    const file = formData.get('file');
    const productId = String(formData.get('product_id') ?? '');
    const kind = String(formData.get('kind') ?? '');
    if (!(file instanceof File) || !file.size || !productId) return NextResponse.json({ error: 'A product and non-empty file are required.' }, { status: 400 });
    if (!['cover', 'social', 'preview'].includes(kind)) return NextResponse.json({ error: 'Private delivery files must use the signed upload workflow.' }, { status: 400 });
    if (file.size > MAX_PUBLIC_ASSET_BYTES || !PUBLIC_MIME.has(file.type)) return NextResponse.json({ error: 'File type or size is not allowed.' }, { status: 400 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id')
      .eq('id', productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

    const path = `products/${product.id}/public/${randomUUID()}.${EXTENSIONS[file.type]}`;
    if (!isManagedProductPath(path, product.id, 'public')) throw new Error('Public asset path is outside the managed product prefix.');
    const { error: uploadError } = await admin.storage.from(PUBLIC_BUCKET).upload(path, file, {
      upsert: false,
      contentType: file.type,
      cacheControl: '31536000',
    });
    if (uploadError) throw uploadError;
    cleanupUploadedObject = () => admin.storage.from(PUBLIC_BUCKET).remove([path]);

    // Upload only. The product form persists the returned path together with
    // delivery/features/components in one recoverable save. Updating the
    // product row or deleting its previous object here would make a later form
    // failure impossible to roll back safely.
    cleanupUploadedObject = null;
    const publicUrl = admin.storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl;
    return NextResponse.json({ ok: true, bucket: PUBLIC_BUCKET, path, public_url: publicUrl }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (cleanupUploadedObject) await cleanupUploadedObject().catch(() => undefined);
    console.error('Store public asset upload failed:', error);
    return NextResponse.json({ error: 'Asset upload failed. Check the file policy and configured storage.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
