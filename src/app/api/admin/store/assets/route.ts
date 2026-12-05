import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireCatalogAdmin, revalidateStore } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { isStoreCatalogAdminEnabled, storeCatalogAdminDisabledResponse } from '@/lib/store/feature';

export const runtime = 'nodejs';

const PUBLIC_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif']);
const PRIVATE_MIME = new Set([
  'application/pdf', 'application/zip', 'application/x-zip-compressed', 'text/plain', 'text/markdown',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'video/mp4', 'video/quicktime',
]);
const EXTENSIONS: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif',
  'application/pdf': 'pdf', 'application/zip': 'zip', 'application/x-zip-compressed': 'zip',
  'text/plain': 'txt', 'text/markdown': 'md', 'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
};

export async function POST(request: Request) {
  if (!isStoreCatalogAdminEnabled()) return storeCatalogAdminDisabledResponse();
  let cleanupUploadedObject: (() => Promise<unknown>) | null = null;
  try {
    const catalogSession = await requireCatalogAdmin();
    const formData = await request.formData();
    const file = formData.get('file');
    const productId = String(formData.get('product_id') ?? '');
    const kind = String(formData.get('kind') ?? '');
    const deliveryItemId = String(formData.get('delivery_item_id') ?? '');
    if (!(file instanceof File) || !file.size || !productId) return NextResponse.json({ error: 'A product and non-empty file are required.' }, { status: 400 });
    if (!['cover', 'social', 'paid_delivery'].includes(kind)) return NextResponse.json({ error: 'Invalid asset kind.' }, { status: 400 });

    // Asset administration is intentionally catalog-scoped: an authenticated
    // member of `admins` may prepare public visuals and buyer-only delivery
    // files while checkout, payments, entitlements and buyer downloads remain
    // behind the separate full-Store gate.
    const admin = catalogSession.adminClient;
    const isPublic = kind !== 'paid_delivery';
    const maxBytes = isPublic ? 10 * 1024 * 1024 : 500 * 1024 * 1024;
    const allowed = isPublic ? PUBLIC_MIME : PRIVATE_MIME;
    if (file.size > maxBytes || !allowed.has(file.type)) return NextResponse.json({ error: 'File type or size is not allowed.' }, { status: 400 });

    const { data: product, error: productError } = await admin
      .from('store_products')
      .select('id,slug,cover_path,social_image_path')
      .eq('id', productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

    let item: { id: string; object_path: string | null } | null = null;
    if (!isPublic) {
      if (!deliveryItemId) return NextResponse.json({ error: 'A buyer-only delivery item is required.' }, { status: 400 });
      const { data, error } = await admin
        .from('store_product_delivery_items')
        .select('id,object_path,access_mode,item_type')
        .eq('id', deliveryItemId)
        .eq('product_id', productId)
        .maybeSingle();
      if (error) throw error;
      if (!data || data.access_mode !== 'buyer_only' || data.item_type !== 'file') return NextResponse.json({ error: 'Paid uploads must target a buyer-only file delivery item.' }, { status: 400 });
      item = data;
    }

    const privateBucket = process.env.STORE_PRIVATE_BUCKET ?? 'store-private';
    if (!isPublic && privateBucket !== 'store-private') throw new Error('Private uploads must target the existing store-private bucket.');
    const bucket = isPublic ? 'store-public' : privateBucket;
    const prefix = isPublic ? 'public' : 'private';
    const path = `products/${product.id}/${prefix}/${randomUUID()}.${EXTENSIONS[file.type]}`;
    const { error: uploadError } = await admin.storage.from(bucket).upload(path, file, {
      upsert: false,
      contentType: file.type,
      cacheControl: isPublic ? '31536000' : 'private, max-age=0',
    });
    if (uploadError) throw uploadError;
    cleanupUploadedObject = () => admin.storage.from(bucket).remove([path]);

    const previousPath = kind === 'cover' ? product.cover_path : kind === 'social' ? product.social_image_path : item?.object_path;
    if (kind === 'cover' || kind === 'social') {
      const column = kind === 'cover' ? 'cover_path' : 'social_image_path';
      const { error } = await admin.from('store_products').update({ [column]: path }).eq('id', product.id);
      if (error) throw error;
    } else if (item) {
      const { error } = await admin
        .from('store_product_delivery_items')
        .update({ object_path: path, mime_type: file.type, size_bytes: file.size })
        .eq('id', item.id)
        .eq('product_id', product.id);
      if (error) throw error;
    }

    cleanupUploadedObject = null;
    const expectedPrefix = isPublic ? 'public' : 'private';
    if (previousPath && previousPath !== path) {
      if (isManagedProductPath(previousPath, product.id, expectedPrefix)) {
        await admin.storage.from(bucket).remove([previousPath]).catch((error) => {
          console.warn('Previous Store asset could not be removed:', error);
        });
      } else {
        console.warn('Previous Store asset path was outside the managed product prefix; it was not deleted.');
      }
    }

    revalidateStore();
    return NextResponse.json({ ok: true, bucket, path }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (cleanupUploadedObject) await cleanupUploadedObject().catch(() => undefined);
    console.error('Store asset upload failed:', error);
    return NextResponse.json({ error: 'Asset upload failed. Check the file policy and configured storage.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
}
