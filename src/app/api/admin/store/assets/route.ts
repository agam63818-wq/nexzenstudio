import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireCatalogAdmin, revalidateStore } from '@/lib/store/admin';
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
    if (!['cover', 'social'].includes(kind)) return NextResponse.json({ error: 'Private delivery files must use the signed upload workflow.' }, { status: 400 });
    if (file.size > MAX_PUBLIC_ASSET_BYTES || !PUBLIC_MIME.has(file.type)) return NextResponse.json({ error: 'File type or size is not allowed.' }, { status: 400 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug,cover_path,social_image_path')
      .eq('id', productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

    const path = `products/${product.id}/public/${randomUUID()}.${EXTENSIONS[file.type]}`;
    const { error: uploadError } = await admin.storage.from(PUBLIC_BUCKET).upload(path, file, {
      upsert: false,
      contentType: file.type,
      cacheControl: '31536000',
    });
    if (uploadError) throw uploadError;
    cleanupUploadedObject = () => admin.storage.from(PUBLIC_BUCKET).remove([path]);

    const previousPath = kind === 'cover' ? product.cover_path : product.social_image_path;
    const column = kind === 'cover' ? 'cover_path' : 'social_image_path';
    const { error: updateError } = await admin.from('store_products').update({ [column]: path }).eq('id', product.id);
    if (updateError) throw updateError;

    cleanupUploadedObject = null;
    if (previousPath && previousPath !== path) {
      if (isManagedProductPath(previousPath, product.id, 'public')) {
        await admin.storage.from(PUBLIC_BUCKET).remove([previousPath]).catch((error) => {
          console.warn('Previous Store asset could not be removed:', error);
        });
      } else {
        console.warn('Previous Store asset path was outside the managed product prefix; it was not deleted.');
      }
    }

    revalidateStore();
    return NextResponse.json({ ok: true, bucket: PUBLIC_BUCKET, path }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (cleanupUploadedObject) await cleanupUploadedObject().catch(() => undefined);
    console.error('Store public asset upload failed:', error);
    return NextResponse.json({ error: 'Asset upload failed. Check the file policy and configured storage.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
