'use server';

import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireCatalogAdmin, revalidateStore, formBoolean, formInteger, formString, parseCsv, slugifyStore, assertStoreSlug, errorMessage } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { isStoreEnabled } from '@/lib/store/feature';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';

export type StoreActionResult = { ok: boolean; message: string; redirectTo?: string };

type DeliveryItemInput = {
  item_type: 'file' | 'text' | 'link' | 'embed';
  access_mode: 'public_preview' | 'buyer_only' | 'admin_only';
  title: string;
  description?: string | null;
  object_path?: string | null;
  external_url?: string | null;
  text_content?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
};

function optionalText(formData: FormData, key: string) {
  const value = formString(formData, key);
  return value || null;
}

function parseDeliveryItems(formData: FormData): DeliveryItemInput[] | null {
  const raw = formString(formData, 'delivery_items_json');
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Delivery items must be valid JSON.');
  }
  if (!Array.isArray(parsed) || parsed.length > 50) throw new Error('Delivery items must be an array of at most 50 items.');

  return parsed.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Delivery item ${index + 1} is invalid.`);
    const value = item as Record<string, unknown>;
    const itemType = value.item_type;
    const accessMode = value.access_mode;
    const title = typeof value.title === 'string' ? value.title.trim() : '';
    if (!['file', 'text', 'link', 'embed'].includes(String(itemType))) throw new Error(`Delivery item ${index + 1} has an invalid type.`);
    if (!['public_preview', 'buyer_only', 'admin_only'].includes(String(accessMode))) throw new Error(`Delivery item ${index + 1} has an invalid access mode.`);
    if (!title || title.length > 160) throw new Error(`Delivery item ${index + 1} needs a title.`);

    const objectPath = typeof value.object_path === 'string' ? value.object_path.trim() : '';
    const externalUrl = typeof value.external_url === 'string' ? value.external_url.trim() : '';
    if (objectPath && (accessMode !== 'buyer_only' || itemType !== 'file')) throw new Error('Storage object paths are private buyer-only file items.');
    if (objectPath && (!objectPath.startsWith('products/') || objectPath.includes('..') || objectPath.startsWith('/'))) throw new Error('Delivery object paths must stay inside products/.');
    if (externalUrl && !['link', 'embed'].includes(String(itemType))) throw new Error('Only link or embed delivery items may contain an external URL.');
    if (externalUrl) {
      try {
        const url = new URL(externalUrl);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      } catch {
        throw new Error(`Delivery item ${index + 1} has an invalid URL.`);
      }
    }

    const sizeValue = Number(value.size_bytes);
    if (Number.isFinite(sizeValue) && sizeValue > MAX_PRIVATE_DELIVERY_BYTES) throw new Error(`Delivery item ${index + 1} exceeds the 500 MiB file limit.`);
    return {
      item_type: itemType as DeliveryItemInput['item_type'],
      access_mode: accessMode as DeliveryItemInput['access_mode'],
      title,
      description: typeof value.description === 'string' ? value.description.trim() || null : null,
      object_path: objectPath || null,
      external_url: externalUrl || null,
      text_content: typeof value.text_content === 'string' ? value.text_content : null,
      mime_type: typeof value.mime_type === 'string' ? value.mime_type.trim() || null : null,
      size_bytes: Number.isFinite(sizeValue) && sizeValue >= 0 ? sizeValue : null,
    };
  });
}

async function productIdFromValue(admin: SupabaseClient, value: string) {
  const { data: byId, error: idError } = await admin.from('store_products').select('id,slug,status').eq('id', value).maybeSingle();
  if (idError && idError.code !== '22P02') throw idError;
  if (byId) return byId;
  const { data: bySlug, error: slugError } = await admin.from('store_products').select('id,slug,status').eq('slug', value).maybeSingle();
  if (slugError) throw slugError;
  return bySlug;
}

function isManagedPrivatePath(path: string, productId: string) {
  return isManagedProductPath(path, productId, 'private');
}

async function hydratePrivateDeliveryItems(admin: SupabaseClient, productId: string, deliveryItems: DeliveryItemInput[]) {
  const hydrated: DeliveryItemInput[] = [];
  for (const [index, item] of deliveryItems.entries()) {
    if (item.item_type !== 'file' || item.access_mode !== 'buyer_only' || !item.object_path) {
      hydrated.push(item);
      continue;
    }
    if (!isManagedPrivatePath(item.object_path, productId)) {
      throw new Error(`Delivery item ${index + 1} has a private object path outside this product's managed prefix.`);
    }

    const { data: objectInfo, error } = await admin.storage.from(PRIVATE_BUCKET).info(item.object_path);
    if (error || !objectInfo) throw new Error(`Delivery item ${index + 1}'s private object was not found. Upload the file again before saving.`);

    const actualSize = Number(objectInfo.size);
    const actualMime = String(objectInfo.contentType ?? '').trim().toLowerCase();
    if (!PRIVATE_MIME.has(actualMime) || !Number.isInteger(actualSize) || actualSize < 1 || actualSize > MAX_PRIVATE_DELIVERY_BYTES) {
      throw new Error(`Delivery item ${index + 1}'s private object failed the MIME or size policy.`);
    }
    if (item.mime_type && item.mime_type !== actualMime) throw new Error(`Delivery item ${index + 1}'s MIME metadata does not match the uploaded object.`);
    if (item.size_bytes && item.size_bytes !== actualSize) throw new Error(`Delivery item ${index + 1}'s size metadata does not match the uploaded object.`);

    hydrated.push({ ...item, mime_type: actualMime, size_bytes: actualSize });
  }
  return hydrated;
}

function assertHttpUrl(value: unknown, label: string) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} needs a URL before publishing.`);
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error(`${label} has an invalid URL.`);
  }
}

async function assertDeliveryItemsPublishable(admin: SupabaseClient, productId: string, deliveryItems: DeliveryItemInput[], options: { requireBuyerDelivery: boolean }) {
  const hydratedItems = await hydratePrivateDeliveryItems(admin, productId, deliveryItems);
  const buyerItems = hydratedItems.filter((item) => item.access_mode === 'buyer_only');
  if (options.requireBuyerDelivery && !buyerItems.length) throw new Error('Add at least one buyer-only delivery item before publishing.');
  for (const item of buyerItems) {
    if (item.item_type === 'file') {
      const sizeBytes = Number(item.size_bytes);
      if (!item.object_path || !isManagedPrivatePath(item.object_path, productId)) {
        throw new Error('Every buyer-only file needs a private object path inside its product-scoped private prefix before publishing.');
      }
      if (!item.mime_type || !PRIVATE_MIME.has(item.mime_type) || !Number.isInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_PRIVATE_DELIVERY_BYTES) {
        throw new Error('Every buyer-only file must use the approved private MIME and size policy before publishing.');
      }
    }
    if (item.item_type === 'link' || item.item_type === 'embed') {
      if (!item.external_url) throw new Error('Every buyer-only link or embed needs a URL before publishing.');
      assertHttpUrl(item.external_url, `Every buyer-only ${item.item_type}`);
    }
    if (item.item_type === 'text' && !item.text_content?.trim()) throw new Error('Every buyer-only text item needs content before publishing.');
  }
  return hydratedItems;
}

async function assertProductCanRemainPublished(
  admin: SupabaseClient,
  productId: string,
  input: { title: string | null; slug: string | null; pricePaise: number; currency: string; description: string | null; productKind: string; deliveryItems?: DeliveryItemInput[]; components?: Array<{ id: string }> },
) {
  if (!input.title?.trim() || !input.slug?.trim() || input.pricePaise <= 0 || input.currency !== 'INR' || !input.description?.trim()) {
    throw new Error('Add a description, INR price and valid product identity before publishing.');
  }

  let deliveryItems = input.deliveryItems;
  if (!deliveryItems) {
    const { data, error } = await admin
      .from('store_product_delivery_items')
      .select('item_type,access_mode,title,description,object_path,external_url,text_content,mime_type,size_bytes')
      .eq('product_id', productId)
      .order('sort_order');
    if (error) throw error;
    deliveryItems = (data ?? []) as DeliveryItemInput[];
  }
  // Catalog-only publishing validates the public offer without turning on
  // private delivery, downloads, orders or entitlements. Full commerce mode
  // keeps the stricter buyer-delivery validation for future use.
  await assertDeliveryItemsPublishable(admin, productId, deliveryItems, { requireBuyerDelivery: isStoreEnabled() });

  if (input.productKind === 'bundle') {
    let components = input.components;
    if (!components) {
      const { data: rows, error: componentError } = await admin
        .from('store_product_components')
        .select('component_product_id')
        .eq('bundle_product_id', productId);
      if (componentError) throw componentError;
      const componentIds = (rows ?? []).map((row) => row.component_product_id);
      if (!componentIds.length) throw new Error('Configure explicit bundle components before publishing.');
      const { data: products, error: productError } = await admin
        .from('store_products')
        .select('id,status')
        .in('id', componentIds);
      if (productError) throw productError;
      if (!products || products.length !== componentIds.length || products.some((product) => product.status !== 'published' || product.id === productId)) {
        throw new Error('Every bundle component must remain published before the bundle can go live.');
      }
      components = componentIds.map((id) => ({ id }));
    }
    if (!components.length) throw new Error('Configure explicit bundle components before publishing.');
  }
}

async function removeStoragePrefix(admin: SupabaseClient, bucket: string, prefix: string) {
  while (true) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset: 0 });
    if (error) throw error;
    const paths = (data ?? []).filter((file) => file.name).map((file) => `${prefix}/${file.name}`);
    if (!paths.length) return;
    const { error: removeError } = await admin.storage.from(bucket).remove(paths);
    if (removeError) throw removeError;
    if (!data || data.length < 1000) return;
  }
}

export async function saveProduct(_previousState: StoreActionResult, formData: FormData): Promise<StoreActionResult> {
  try {
    const { user, adminClient: admin } = await requireCatalogAdmin();
    const id = formString(formData, 'id') || null;
    const title = formString(formData, 'title');
    const slug = slugifyStore(formString(formData, 'slug') || title);
    const pricePaise = formInteger(formData, 'price_paise', -1);
    const compareRaw = formString(formData, 'compare_at_paise');
    const compareAtPaise = compareRaw ? Number(compareRaw) : null;
    const currency = formString(formData, 'currency', 'INR').toUpperCase();
    const productKind = formString(formData, 'product_kind', 'single');
    const accent = formString(formData, 'accent', 'violet');
    let deliveryItems = parseDeliveryItems(formData);
    const featureValues = formString(formData, 'features').split('\n').map((item) => item.trim()).filter(Boolean);
    if (featureValues.length > 24) throw new Error('A product can have at most 24 features.');
    const features = featureValues;
    if (features.some((feature) => feature.length > 240)) throw new Error('Each product feature must be 240 characters or fewer.');
    const coverPath = optionalText(formData, 'cover_path');
    const socialImagePath = optionalText(formData, 'social_image_path');
    const existingProduct = id ? await productIdFromValue(admin, id) : null;
    if (id && !existingProduct) throw new Error('Product not found.');
    const existingProductId = existingProduct?.id ?? null;
    for (const publicPath of [coverPath, socialImagePath]) {
      if (!publicPath) continue;
      if (!existingProductId || !publicPath.startsWith(`products/${existingProductId}/public/`) || publicPath.includes('..') || publicPath.startsWith('/')) {
        throw new Error('Public asset paths must belong to this product and use the public asset prefix.');
      }
    }
    for (const item of deliveryItems ?? []) {
      if (!item.object_path) continue;
      if (!existingProductId || !isManagedPrivatePath(item.object_path, existingProductId)) {
        throw new Error('Private delivery object paths must belong to this product. Upload the file through its delivery row.');
      }
    }
    if (deliveryItems && existingProductId) deliveryItems = await hydratePrivateDeliveryItems(admin, existingProductId, deliveryItems);

    if (!title || title.length > 180) throw new Error('A product title is required.');
    assertStoreSlug(slug);
    if (!Number.isInteger(pricePaise) || pricePaise < 0) throw new Error('Price must be an integer number of paise.');
    if (compareAtPaise !== null && (!Number.isInteger(compareAtPaise) || compareAtPaise < pricePaise)) throw new Error('Compare-at price must be at least the product price.');
    if (currency !== 'INR') throw new Error('The current Razorpay checkout supports INR products only.');
    if (!['single', 'bundle'].includes(productKind)) throw new Error('Invalid product kind.');
    if (!['violet', 'cyan', 'pink', 'gold'].includes(accent)) throw new Error('Invalid product accent.');
    const selectedComponentSlugs = formData.getAll('component_slug').flatMap((value) => typeof value === 'string' ? [value.trim()] : []).filter(Boolean);
    const componentSlugs = selectedComponentSlugs.length ? [...new Set(selectedComponentSlugs)].slice(0, 50) : parseCsv(formString(formData, 'component_slugs'));
    let validatedComponents: Array<{ id: string; slug: string }> = [];
    if (productKind === 'bundle') {
      if (!componentSlugs.length) throw new Error('A bundle needs at least one explicitly configured component product.');
      const { data: components, error: componentError } = await admin.from('store_products').select('id,slug').in('slug', componentSlugs).eq('status', 'published');
      if (componentError) throw componentError;
      if (!components || components.length !== componentSlugs.length) throw new Error('Every bundle component must be an existing published product.');
      validatedComponents = components;
    }

    if (existingProduct?.status === 'published') {
      await assertProductCanRemainPublished(admin, existingProduct.id, {
        title,
        slug,
        pricePaise,
        currency,
        description: optionalText(formData, 'description'),
        productKind,
        deliveryItems: deliveryItems ?? undefined,
        components: productKind === 'bundle' ? validatedComponents : [],
      });
    }

    const payload = {
      slug,
      title,
      eyebrow: optionalText(formData, 'eyebrow'),
      short_description: optionalText(formData, 'short_description'),
      description: optionalText(formData, 'description'),
      category: optionalText(formData, 'category'),
      format_label: optionalText(formData, 'format_label'),
      delivery_label: optionalText(formData, 'delivery_label'),
      price_paise: pricePaise,
      currency,
      compare_at_paise: compareAtPaise,
      accent,
      product_kind: productKind,
      badge: optionalText(formData, 'badge'),
      featured: formBoolean(formData, 'featured'),
      tags: parseCsv(formString(formData, 'tags')),
      cover_path: coverPath,
      social_image_path: socialImagePath,
      seo_title: optionalText(formData, 'seo_title'),
      seo_description: optionalText(formData, 'seo_description'),
      updated_by: user.id,
    };

    let productId: string;
    let previousSlug = slug;
    if (existingProduct) {
      productId = existingProduct.id;
      previousSlug = existingProduct.slug;
      if (existingProduct.status === 'published' && previousSlug !== slug) throw new Error('Published product URLs are stable. Archive it and create a new slug instead of breaking an existing link.');
      if (validatedComponents.some((component) => component.id === productId)) throw new Error('A bundle cannot contain itself.');
      const { error } = await admin.from('store_products').update(payload).eq('id', productId);
      if (error) throw error;
    } else {
      const { data, error } = await admin.from('store_products').insert({ ...payload, status: 'draft', created_by: user.id }).select('id').single();
      if (error) throw error;
      productId = data.id;
    }

    if (deliveryItems !== null) {
      const { error: deleteError } = await admin.from('store_product_delivery_items').delete().eq('product_id', productId);
      if (deleteError) throw deleteError;
      if (deliveryItems.length) {
        const { error: deliveryError } = await admin.from('store_product_delivery_items').insert(deliveryItems.map((item, index) => ({ ...item, product_id: productId, sort_order: index })));
        if (deliveryError) throw deliveryError;
      }
    }

    const { error: deleteFeatureError } = await admin.from('store_product_features').delete().eq('product_id', productId);
    if (deleteFeatureError) throw deleteFeatureError;
    if (features.length) {
      const { error: featureError } = await admin.from('store_product_features').insert(features.map((label, index) => ({ product_id: productId, sort_order: index, label })));
      if (featureError) throw featureError;
    }

    if (productKind === 'bundle') {
      const { error: deleteComponentError } = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
      if (deleteComponentError) throw deleteComponentError;
      const { error: insertComponentError } = await admin.from('store_product_components').insert(validatedComponents.map((component, index) => ({ bundle_product_id: productId, component_product_id: component.id, sort_order: index, quantity: 1 })));
      if (insertComponentError) throw insertComponentError;
    } else {
      const { error: clearComponentError } = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
      if (clearComponentError) throw clearComponentError;
    }

    revalidateStore();
    return { ok: true, message: 'Product saved successfully.', redirectTo: `/admin/store/products/${productId}?saved=1` };
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    return { ok: false, message: errorMessage(error) };
  }
}

export async function setProductStatus(id: string, status: 'draft' | 'published' | 'archived'): Promise<void> {
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const product = await productIdFromValue(admin, id);
    if (!product) throw new Error('Product not found.');

    if (status === 'published') {
      const { data: detail, error: detailError } = await admin.from('store_products').select('id,title,slug,price_paise,currency,product_kind,description').eq('id', product.id).single();
      if (detailError) throw detailError;
      await assertProductCanRemainPublished(admin, product.id, {
        title: detail.title,
        slug: detail.slug,
        pricePaise: Number(detail.price_paise),
        currency: detail.currency,
        description: detail.description,
        productKind: detail.product_kind,
      });
    }

    const { data: updatedProduct, error } = await admin
      .from('store_products')
      .update({ status, published_at: status === 'published' ? new Date().toISOString() : null })
      .eq('id', product.id)
      .eq('status', product.status)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!updatedProduct) throw new Error('The product state changed while this action was running. Refresh and try again.');
    revalidateStore();
    redirect(`/admin/store/products?status=${encodeURIComponent(status)}`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/products?error=${encodeURIComponent(errorMessage(error))}`);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  try {
    const { adminClient: admin } = await requireCatalogAdmin();
    const product = await productIdFromValue(admin, id);
    if (!product) throw new Error('Product not found.');
    if (product.status === 'published') throw new Error('Archive the published product before deleting it.');

    const [{ data: productAssets, error: assetError }, { data: deliveryAssets, error: deliveryAssetError }] = await Promise.all([
      admin.from('store_products').select('cover_path,social_image_path').eq('id', product.id).single(),
      admin.from('store_product_delivery_items').select('object_path').eq('product_id', product.id),
    ]);
    if (assetError) throw assetError;
    if (deliveryAssetError) throw deliveryAssetError;
    for (const path of [productAssets?.cover_path, productAssets?.social_image_path]) {
      if (path && !isManagedProductPath(path, product.id, 'public')) throw new Error('A public asset path is outside the managed product prefix. Resolve it before deleting.');
    }
    for (const item of deliveryAssets ?? []) {
      if (item.object_path && !isManagedPrivatePath(item.object_path, product.id)) throw new Error('A private delivery path is outside the managed product prefix. Resolve it before deleting.');
    }

    const checks = await Promise.all([
      admin.from('store_order_items').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_entitlements').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_product_access').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_product_components').select('bundle_product_id', { count: 'exact', head: true }).eq('component_product_id', product.id),
      admin.from('store_product_components').select('bundle_product_id', { count: 'exact', head: true }).eq('bundle_product_id', product.id),
      admin.from('store_sales_page_block_products').select('block_id', { count: 'exact', head: true }).eq('product_id', product.id),
      admin.from('store_coupons').select('id', { count: 'exact', head: true }).eq('product_id', product.id),
    ]);
    for (const check of checks) if (check.error) throw check.error;
    if (checks.some((check) => (check.count ?? 0) > 0)) throw new Error('This product has commerce or page references. Archive it instead of deleting it.');

    const { data: currentProduct, error: currentProductError } = await admin.from('store_products').select('status').eq('id', product.id).maybeSingle();
    if (currentProductError) throw currentProductError;
    if (!currentProduct || currentProduct.status === 'published' || currentProduct.status !== product.status) throw new Error('The product state changed while this action was running. Refresh and try again.');

    const privateBucket = process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET;
    if (privateBucket !== PRIVATE_BUCKET) throw new Error('Private storage is misconfigured.');

    const { data: deletedProduct, error } = await admin
      .from('store_products')
      .delete()
      .eq('id', product.id)
      .eq('status', product.status)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!deletedProduct) throw new Error('The product state changed while this action was running. Refresh and try again.');

    // Delete the database row first so a concurrent reference cannot leave a
    // live product without its files. Storage cleanup is best-effort after the
    // row is gone; an orphaned managed prefix is safer than deleting assets
    // while the product deletion is rejected.
    try {
      await removeStoragePrefix(admin, 'store-public', `products/${product.id}/public`);
      await removeStoragePrefix(admin, privateBucket, `products/${product.id}/private`);
    } catch (cleanupError) {
      console.warn('Deleted Store product assets could not be fully cleaned up:', cleanupError);
    }

    revalidateStore();
    redirect('/admin/store/products?status=deleted');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    redirect(`/admin/store/products?error=${encodeURIComponent(errorMessage(error))}`);
  }
}
