'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireCatalogAdmin, revalidateStore, formBoolean, formString, parseCsv, slugifyStore, assertStoreSlug, errorMessage } from '@/lib/store/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { MAX_PRIVATE_DELIVERY_BYTES, MAX_PUBLIC_ASSET_BYTES, PRIVATE_BUCKET, PRIVATE_MIME, PUBLIC_BUCKET, PUBLIC_MIME } from '@/lib/store/asset-policy';
import { assertHttpsUrl, isHttpsUrl } from '@/lib/store/url-policy';
import { isProductImageMarker, parseProductImageMarker, PRODUCT_IMAGE_MARKER } from '@/lib/store/product-image';

export type StoreActionResult = { ok: boolean; message: string; redirectTo?: string };

type ProductImageInput = {
  path?: string | null;
  url: string;
  alt?: string | null;
};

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

/** Convert an owner-facing rupee amount to integer paise without floating-point rounding. */
function parseRupeesToPaise(value: string, label = 'Price') {
  const raw = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error(`${label} must be a valid rupee amount, for example 499 or 499.50.`);
  const [whole, fraction = ''] = raw.split('.');
  const paise = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise) || paise < 0) throw new Error(`${label} is too large.`);
  return paise;
}

function parseOptionalRupees(value: string, label: string) {
  return value ? parseRupeesToPaise(value, label) : null;
}

function parseProductImages(formData: FormData): ProductImageInput[] {
  const raw = formString(formData, 'product_images_json');
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Product previews must be valid image data.');
  }
  if (!Array.isArray(parsed) || parsed.length > 5) throw new Error('Add up to five product preview images.');
  return parsed.flatMap((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Preview image ${index + 1} is invalid.`);
    const value = item as Record<string, unknown>;
    const url = typeof value.url === 'string' ? value.url.trim() : '';
    const path = typeof value.path === 'string' ? value.path.trim() : '';
    const alt = typeof value.alt === 'string' ? value.alt.trim() : '';
    if (!url && !path) return [];
    if (!isHttpsUrl(url)) throw new Error(`Preview image ${index + 1} must use a valid HTTPS URL.`);
    if (path && (path.includes('..') || path.startsWith('/'))) throw new Error(`Preview image ${index + 1} has an invalid public path.`);
    return [{ path: path || null, url, alt: alt.slice(0, 160) || null }];
  });
}

function imageDeliveryRows(images: ProductImageInput[]) {
  return images.map((image, index) => ({
    item_type: 'embed' as const,
    access_mode: 'public_preview' as const,
    title: `Product preview ${index + 1}`,
    description: `${PRODUCT_IMAGE_MARKER}${JSON.stringify({ path: image.path ?? null, alt: image.alt ?? null })}`,
    object_path: null,
    external_url: image.url,
    text_content: null,
    mime_type: null,
    size_bytes: null,
  }));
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
      // Product preview image rows are persisted separately from this buyer
      // delivery payload, so every submitted delivery URL is buyer-only.
      if (accessMode !== 'buyer_only') throw new Error(`Delivery item ${index + 1} links must be buyer-only.`);
      if (!isHttpsUrl(externalUrl)) throw new Error(`Delivery item ${index + 1} must use a valid HTTPS URL.`);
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
  const { data: byId, error: idError } = await admin.from('store_products').select('id,slug,status,updated_at').eq('id', value).maybeSingle();
  if (idError && idError.code !== '22P02') throw idError;
  if (byId) return byId;
  const { data: bySlug, error: slugError } = await admin.from('store_products').select('id,slug,status,updated_at').eq('slug', value).maybeSingle();
  if (slugError) throw slugError;
  return bySlug;
}

function isManagedPrivatePath(path: string, productId: string) {
  return isManagedProductPath(path, productId, 'private');
}

type ProductSnapshot = {
  product: Record<string, unknown>;
  delivery: Array<Record<string, unknown>>;
  features: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
};

async function readProductSnapshot(admin: SupabaseClient, productId: string): Promise<ProductSnapshot> {
  const [{ data: product, error: productError }, { data: delivery, error: deliveryError }, { data: features, error: featureError }, { data: components, error: componentError }] = await Promise.all([
    admin.from('store_products').select('*').eq('id', productId).maybeSingle(),
    admin.from('store_product_delivery_items').select('*').eq('product_id', productId).order('sort_order'),
    admin.from('store_product_features').select('*').eq('product_id', productId).order('sort_order'),
    admin.from('store_product_components').select('*').eq('bundle_product_id', productId).order('sort_order'),
  ]);
  if (productError) throw productError;
  if (deliveryError) throw deliveryError;
  if (featureError) throw featureError;
  if (componentError) throw componentError;
  if (!product) throw new Error('Product not found.');
  return {
    product: product as Record<string, unknown>,
    delivery: (delivery ?? []) as Array<Record<string, unknown>>,
    features: (features ?? []) as Array<Record<string, unknown>>,
    components: (components ?? []) as Array<Record<string, unknown>>,
  };
}

function insertableDeliveryRow(row: Record<string, unknown>, productId: string, sortOrder: number) {
  // Do not rely on the database default here. Some existing Store deployments
  // have the UUID column but reject an omitted/defaulted id, and an explicit
  // null id must never be sent to PostgREST. Preserve trusted snapshot IDs;
  // assign every new delivery row an application-generated UUID.
  const id = typeof row.id === 'string' && row.id.trim() ? row.id : randomUUID();
  return {
    id,
    product_id: productId,
    sort_order: sortOrder,
    item_type: row.item_type,
    access_mode: row.access_mode,
    title: row.title,
    description: row.description ?? null,
    object_path: row.object_path ?? null,
    external_url: row.external_url ?? null,
    text_content: row.text_content ?? null,
    mime_type: row.mime_type ?? null,
    size_bytes: row.size_bytes ?? null,
  };
}

function preservedDeliveryRows(rows: Array<Record<string, unknown>>) {
  // The editor intentionally edits buyer-only rows. Public previews and
  // admin-only rows are carried forward byte-for-byte instead of being erased
  // by a buyer-delivery save. Image marker rows are rebuilt from the image
  // editor so removed previews can actually be removed.
  return rows.filter((row) => row.access_mode !== 'buyer_only' && !isProductImageMarker(row.description));
}

function publicPreviewStoragePaths(rows: Array<Record<string, unknown>>, productId: string) {
  return rows.flatMap((row) => {
    const metadata = parseProductImageMarker(row.description);
    return metadata?.path && isManagedProductPath(metadata.path, productId, 'public') ? [metadata.path] : [];
  });
}

function managedPath(value: unknown, productId: string, prefix: 'public' | 'private') {
  return typeof value === 'string' && isManagedProductPath(value, productId, prefix) ? value : null;
}

function snapshotStoragePaths(snapshot: ProductSnapshot, productId: string) {
  const publicPaths = [
    managedPath(snapshot.product.cover_path, productId, 'public'),
    managedPath(snapshot.product.social_image_path, productId, 'public'),
    ...publicPreviewStoragePaths(snapshot.delivery, productId),
  ].filter((path): path is string => Boolean(path));
  const privatePaths = snapshot.delivery.flatMap((row) => managedPath(row.object_path, productId, 'private') ?? []);
  return { publicPaths, privatePaths };
}

function submittedStoragePaths(productId: string, coverPath: string | null, socialImagePath: string | null, images: ProductImageInput[], deliveryRows: Array<Record<string, unknown>>) {
  return {
    publicPaths: [
      managedPath(coverPath, productId, 'public'),
      managedPath(socialImagePath, productId, 'public'),
      ...images.flatMap((image) => managedPath(image.path, productId, 'public') ?? []),
      ...publicPreviewStoragePaths(deliveryRows, productId),
    ].filter((path): path is string => Boolean(path)),
    privatePaths: deliveryRows.flatMap((row) => managedPath(row.object_path, productId, 'private') ?? []),
  };
}

async function removeStorageObjects(admin: SupabaseClient, bucket: string, paths: string[]) {
  const unique = [...new Set(paths)].filter(Boolean);
  for (let index = 0; index < unique.length; index += 100) {
    const { error } = await admin.storage.from(bucket).remove(unique.slice(index, index + 100));
    if (error) throw error;
  }
}

async function cleanupReplacedProductAssets(admin: SupabaseClient, productId: string, snapshot: ProductSnapshot, next: { publicPaths: string[]; privatePaths: string[] }) {
  const previous = snapshotStoragePaths(snapshot, productId);
  await removeStorageObjects(admin, PUBLIC_BUCKET, previous.publicPaths.filter((path) => !next.publicPaths.includes(path)));
  await removeStorageObjects(admin, PRIVATE_BUCKET, previous.privatePaths.filter((path) => !next.privatePaths.includes(path)));
}

async function deleteProductChildren(admin: SupabaseClient, productId: string) {
  const componentDelete = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
  if (componentDelete.error) throw componentDelete.error;
  const featureDelete = await admin.from('store_product_features').delete().eq('product_id', productId);
  if (featureDelete.error) throw featureDelete.error;
  const deliveryDelete = await admin.from('store_product_delivery_items').delete().eq('product_id', productId);
  if (deliveryDelete.error) throw deliveryDelete.error;
}

async function restoreProductSnapshot(admin: SupabaseClient, snapshot: ProductSnapshot) {
  const productId = String(snapshot.product.id);
  await deleteProductChildren(admin, productId);
  const productPayload = Object.fromEntries(Object.entries(snapshot.product).filter(([key]) => !['id', 'created_at', 'updated_at'].includes(key)));
  const { error: productError } = await admin.from('store_products').update(productPayload).eq('id', productId);
  if (productError) throw productError;
  if (snapshot.delivery.length) {
    const { error } = await admin.from('store_product_delivery_items').insert(snapshot.delivery.map((row, index) => insertableDeliveryRow(row, productId, Number(row.sort_order ?? index))));
    if (error) throw error;
  }
  if (snapshot.features.length) {
    const { error } = await admin.from('store_product_features').insert(snapshot.features.map((row, index) => ({
      ...(typeof row.id === 'string' ? { id: row.id } : {}),
      product_id: productId,
      sort_order: Number(row.sort_order ?? index),
      label: row.label,
    })));
    if (error) throw error;
  }
  if (snapshot.components.length) {
    const { error } = await admin.from('store_product_components').insert(snapshot.components.map((row, index) => ({
      bundle_product_id: productId,
      component_product_id: row.component_product_id,
      sort_order: Number(row.sort_order ?? index),
      quantity: Number(row.quantity ?? 1),
    })));
    if (error) throw error;
  }
}

async function rollbackProductMutation(admin: SupabaseClient, productId: string, snapshot: ProductSnapshot | null, expectedUpdatedAt: string | null) {
  const { data: current, error: currentError } = await admin
    .from('store_products')
    .select('updated_at')
    .eq('id', productId)
    .maybeSingle();
  if (currentError) throw currentError;
  if (!current) throw new Error('The product disappeared before the save could be recovered.');
  if (expectedUpdatedAt && current.updated_at !== expectedUpdatedAt) {
    throw new Error('The product changed during recovery; refusing to overwrite the newer edit.');
  }

  if (snapshot) {
    await restoreProductSnapshot(admin, snapshot);
    return;
  }
  await deleteProductChildren(admin, productId);
  let deleteQuery = admin.from('store_products').delete().eq('id', productId);
  if (expectedUpdatedAt) deleteQuery = deleteQuery.eq('updated_at', expectedUpdatedAt);
  const { error } = await deleteQuery;
  if (error) throw error;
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
    assertHttpsUrl(value, label);
  } catch {
    throw new Error(`${label} must use a valid HTTPS URL.`);
  }
}

async function assertPublicAssetReady(admin: SupabaseClient, productId: string, path: string, label: string) {
  if (isHttpsUrl(path)) {
    assertHttpsUrl(path, label);
    return;
  }
  if (!isManagedProductPath(path, productId, 'public')) throw new Error(`${label} must use this product's managed public asset path or an HTTPS link.`);
  const { data, error } = await admin.storage.from(PUBLIC_BUCKET).info(path);
  const size = Number(data?.size);
  const mime = String(data?.contentType ?? '').trim().toLowerCase();
  if (error || !data || !PUBLIC_MIME.has(mime) || !Number.isInteger(size) || size < 1 || size > MAX_PUBLIC_ASSET_BYTES) {
    throw new Error(`${label} was not found or failed the public image policy.`);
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
  input: { title: string | null; slug: string | null; pricePaise: number; currency: string; coverPath: string | null; description?: string | null; productKind: string; deliveryItems?: DeliveryItemInput[]; components?: Array<{ id: string }> },
) {
  if (!input.title?.trim() || !input.slug?.trim() || input.pricePaise <= 0 || input.currency !== 'INR') {
    throw new Error('Add a title and valid INR price before publishing.');
  }
  if (!input.coverPath?.trim()) throw new Error('Add a public cover image or HTTPS cover link before publishing.');
  await assertPublicAssetReady(admin, productId, input.coverPath, 'Cover image');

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
  // Publishing is a promise to buyers even when checkout is currently disabled:
  // require a verified buyer delivery now so enabling payments later cannot expose
  // an incomplete product. The feature flag still controls checkout itself.
  await assertDeliveryItemsPublishable(admin, productId, deliveryItems, { requireBuyerDelivery: true });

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

async function listStoragePrefix(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const entry of data ?? []) {
      if (!entry.name) continue;
      const child = `${prefix}/${entry.name}`;
      if (entry.id || entry.metadata) files.push(child);
      else files.push(...await listStoragePrefix(admin, bucket, child));
    }
    if (!data || data.length < 1000) break;
  }
  return files;
}

async function removeStoragePrefix(admin: SupabaseClient, bucket: string, prefix: string) {
  const paths = await listStoragePrefix(admin, bucket, prefix);
  await removeStorageObjects(admin, bucket, paths);
}

export async function saveProduct(_previousState: StoreActionResult, formData: FormData): Promise<StoreActionResult> {
  let productId: string | null = null;
  let snapshot: ProductSnapshot | null = null;
  let mutationStarted = false;
  let nextStorage: { publicPaths: string[]; privatePaths: string[] } | null = null;
  let productWriteUpdatedAt: string | null = null;
  let rollbackAdmin: SupabaseClient | null = null;
  try {
    const { user, adminClient: admin } = await requireCatalogAdmin();
    rollbackAdmin = admin;
    const id = formString(formData, 'id') || null;
    const title = formString(formData, 'title');
    const slug = slugifyStore(formString(formData, 'slug') || title);
    const pricePaise = parseRupeesToPaise(formString(formData, 'price_rupees'), 'Price');
    const compareAtPaise = parseOptionalRupees(formString(formData, 'compare_at_rupees'), 'Compare-at price');
    const currency = formString(formData, 'currency', 'INR').toUpperCase();
    const productKind = formString(formData, 'product_kind', 'single');
    const accent = formString(formData, 'accent', 'violet');
    const saveMode = formString(formData, 'save_mode', 'draft');
    if (!['draft', 'publish'].includes(saveMode)) throw new Error('Choose Save as draft or Save & Publish.');
    const productImages = parseProductImages(formData);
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
    if (existingProductId) snapshot = await readProductSnapshot(admin, existingProductId);

    for (const [label, publicPath] of [['Cover', coverPath], ['Social image', socialImagePath]] as const) {
      if (!publicPath || isHttpsUrl(publicPath)) continue;
      if (!existingProductId || !isManagedProductPath(publicPath, existingProductId, 'public')) {
        throw new Error(`${label} must use this product's managed public asset path or an HTTPS link.`);
      }
    }
    if (productImages.some((image) => image.path && (!existingProductId || !isManagedProductPath(image.path, existingProductId, 'public')))) {
      throw new Error('Preview images must use this product\'s managed public asset paths.');
    }
    for (const item of deliveryItems ?? []) {
      if (!item.object_path) continue;
      if (!existingProductId || !isManagedPrivatePath(item.object_path, existingProductId)) {
        throw new Error('Private delivery object paths must belong to this product. Upload the file through its delivery row.');
      }
    }
    if (deliveryItems && existingProductId) deliveryItems = await hydratePrivateDeliveryItems(admin, existingProductId, deliveryItems);
    if (existingProductId) {
      for (const [index, image] of productImages.entries()) {
        if (image.path) await assertPublicAssetReady(admin, existingProductId, image.path, `Preview image ${index + 1}`);
      }
    }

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

    const targetStatus = saveMode === 'publish' ? 'published' : 'draft';
    if (existingProductId) {
      // Compute the post-save asset set before the first mutation so a failure
      // during any dependent write can still clean up newly submitted objects.
      const plannedRows = deliveryItems !== null
        ? [
            ...deliveryItems.map((item) => item as unknown as Record<string, unknown>),
            ...(snapshot ? preservedDeliveryRows(snapshot.delivery) : []),
            ...imageDeliveryRows(productImages).map((item) => item as unknown as Record<string, unknown>),
          ]
        : (snapshot?.delivery ?? []);
      nextStorage = submittedStoragePaths(existingProductId, coverPath, socialImagePath, productImages, plannedRows);
    }
    if (targetStatus === 'published' && existingProduct) {
      await assertProductCanRemainPublished(admin, existingProduct.id, {
        title,
        slug,
        pricePaise,
        currency,
        coverPath,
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
      status: 'draft' as const,
      published_at: null,
      updated_by: user.id,
    };

    if (existingProduct) {
      productId = existingProduct.id;
      if (existingProduct.status === 'published' && existingProduct.slug !== slug) throw new Error('Published product URLs are stable. Archive it and create a new slug instead of breaking an existing link.');
      if (validatedComponents.some((component) => component.id === productId)) throw new Error('A bundle cannot contain itself.');

      let updateQuery = admin.from('store_products').update(payload).eq('id', productId);
      if (typeof existingProduct.updated_at === 'string') updateQuery = updateQuery.eq('updated_at', existingProduct.updated_at);
      const { data: updatedProduct, error } = await updateQuery.select('id,updated_at').maybeSingle();
      if (error) throw error;
      if (!updatedProduct) throw new Error('The product changed while this save was running. Refresh and try again.');
      productWriteUpdatedAt = typeof updatedProduct.updated_at === 'string' ? updatedProduct.updated_at : null;
      mutationStarted = true;
    } else {
      const { data, error } = await admin.from('store_products').insert({ ...payload, created_by: user.id }).select('id,updated_at').single();
      if (error) throw error;
      productId = data.id;
      productWriteUpdatedAt = typeof data.updated_at === 'string' ? data.updated_at : null;
      mutationStarted = true;
      const plannedRows = deliveryItems?.map((item) => item as unknown as Record<string, unknown>) ?? [];
      nextStorage = submittedStoragePaths(productId as string, coverPath, socialImagePath, productImages, [
        ...plannedRows,
        ...imageDeliveryRows(productImages).map((item) => item as unknown as Record<string, unknown>),
      ]);
      if (targetStatus === 'published') {
        await assertProductCanRemainPublished(admin, productId as string, {
          title,
          slug,
          pricePaise,
          currency,
          coverPath,
          description: optionalText(formData, 'description'),
          productKind,
          deliveryItems: deliveryItems ?? undefined,
          components: productKind === 'bundle' ? validatedComponents : [],
        });
      }
    }

    if (deliveryItems !== null && productId) {
      const preserved = snapshot ? preservedDeliveryRows(snapshot.delivery) : [];
      const plannedRows = [
        ...deliveryItems.map((item) => item as unknown as Record<string, unknown>),
        ...preserved,
        ...imageDeliveryRows(productImages).map((item) => item as unknown as Record<string, unknown>),
      ].map((item, index) => ({ ...item, product_id: productId, sort_order: index }));
      nextStorage = submittedStoragePaths(productId, coverPath, socialImagePath, productImages, plannedRows);
    }

    let finalDeliveryRows: Array<Record<string, unknown>> | null = null;
    if (deliveryItems !== null) {
      const preserved = snapshot ? preservedDeliveryRows(snapshot.delivery) : [];
      const rowInputs: Array<Record<string, unknown>> = [
        ...deliveryItems.map((item) => item as unknown as Record<string, unknown>),
        ...preserved,
        ...imageDeliveryRows(productImages).map((item) => item as unknown as Record<string, unknown>),
      ];
      finalDeliveryRows = rowInputs.map((item, index) => ({ ...item, product_id: productId, sort_order: index }));
      const { error: deleteError } = await admin.from('store_product_delivery_items').delete().eq('product_id', productId);
      if (deleteError) throw deleteError;
      if (finalDeliveryRows.length) {
        const { error: deliveryError } = await admin.from('store_product_delivery_items').insert(finalDeliveryRows.map((item) => insertableDeliveryRow(item, productId as string, Number(item.sort_order))));
        if (deliveryError) throw deliveryError;
      }
      nextStorage = submittedStoragePaths(productId as string, coverPath, socialImagePath, productImages, finalDeliveryRows);
    }

    const { error: deleteFeatureError } = await admin.from('store_product_features').delete().eq('product_id', productId);
    if (deleteFeatureError) throw deleteFeatureError;
    if (features.length) {
      const { error: featureError } = await admin.from('store_product_features').insert(features.map((label, index) => ({ product_id: productId, sort_order: index, label })));
      if (featureError) throw featureError;
    }

    const { error: deleteComponentError } = await admin.from('store_product_components').delete().eq('bundle_product_id', productId);
    if (deleteComponentError) throw deleteComponentError;
    if (productKind === 'bundle') {
      const { error: insertComponentError } = await admin.from('store_product_components').insert(validatedComponents.map((component, index) => ({ bundle_product_id: productId, component_product_id: component.id, sort_order: index, quantity: 1 })));
      if (insertComponentError) throw insertComponentError;
    }

    if (targetStatus === 'published') {
      let publishQuery = admin
        .from('store_products')
        .update({ status: 'published', published_at: new Date().toISOString() })
        .eq('id', productId)
        .eq('status', 'draft');
      if (productWriteUpdatedAt) publishQuery = publishQuery.eq('updated_at', productWriteUpdatedAt);
      const { data: publishedProduct, error: publishError } = await publishQuery.select('id,updated_at').maybeSingle();
      if (publishError) throw publishError;
      if (!publishedProduct) throw new Error('The product changed before it could be published. Refresh and try again.');
      productWriteUpdatedAt = typeof publishedProduct.updated_at === 'string' ? publishedProduct.updated_at : productWriteUpdatedAt;
    }

    if (snapshot && nextStorage) {
      await cleanupReplacedProductAssets(admin, productId as string, snapshot, nextStorage).catch((error) => {
        console.warn('Replaced Store assets could not be fully cleaned up:', error);
      });
    }
    revalidateStore();
    return { ok: true, message: 'Product saved successfully.', redirectTo: `/admin/store/products/${productId}?saved=1` };
  } catch (error) {
    if (mutationStarted && productId && rollbackAdmin) {
      let rollbackSucceeded = false;
      try {
        await rollbackProductMutation(rollbackAdmin, productId, snapshot, productWriteUpdatedAt);
        rollbackSucceeded = true;
      } catch (rollbackError) {
        console.error('Store product save rollback failed; manual reconciliation is required:', rollbackError);
      }
      if (rollbackSucceeded && nextStorage) {
        const previous = snapshot ? snapshotStoragePaths(snapshot, productId) : { publicPaths: [], privatePaths: [] };
        await removeStorageObjects(rollbackAdmin, PUBLIC_BUCKET, nextStorage.publicPaths.filter((path) => !previous.publicPaths.includes(path))).catch((cleanupError) => {
          console.warn('New Store public assets could not be cleaned up after rollback:', cleanupError);
        });
        await removeStorageObjects(rollbackAdmin, PRIVATE_BUCKET, nextStorage.privatePaths.filter((path) => !previous.privatePaths.includes(path))).catch((cleanupError) => {
          console.warn('New Store private assets could not be cleaned up after rollback:', cleanupError);
        });
      }
    }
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
      const { data: detail, error: detailError } = await admin.from('store_products').select('id,title,slug,price_paise,currency,cover_path,product_kind,description').eq('id', product.id).single();
      if (detailError) throw detailError;
      await assertProductCanRemainPublished(admin, product.id, {
        title: detail.title,
        slug: detail.slug,
        pricePaise: Number(detail.price_paise),
        currency: detail.currency,
        coverPath: detail.cover_path,
        description: detail.description,
        productKind: detail.product_kind,
      });
    }

    let statusQuery = admin
      .from('store_products')
      .update({ status, published_at: status === 'published' ? new Date().toISOString() : null })
      .eq('id', product.id)
      .eq('status', product.status);
    if (typeof product.updated_at === 'string') statusQuery = statusQuery.eq('updated_at', product.updated_at);
    const { data: updatedProduct, error } = await statusQuery.select('id').maybeSingle();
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
      if (path && !isHttpsUrl(path) && !isManagedProductPath(path, product.id, 'public')) throw new Error('A public asset path is outside the managed product prefix. Resolve it before deleting.');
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

    const { data: currentProduct, error: currentProductError } = await admin.from('store_products').select('status,updated_at').eq('id', product.id).maybeSingle();
    if (currentProductError) throw currentProductError;
    if (!currentProduct || currentProduct.status === 'published' || currentProduct.status !== product.status || (typeof product.updated_at === 'string' && currentProduct.updated_at !== product.updated_at)) {
      throw new Error('The product state changed while this action was running. Refresh and try again.');
    }

    const privateBucket = process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET;
    if (privateBucket !== PRIVATE_BUCKET) throw new Error('Private storage is misconfigured.');

    let deleteQuery = admin
      .from('store_products')
      .delete()
      .eq('id', product.id)
      .eq('status', product.status);
    if (typeof product.updated_at === 'string') deleteQuery = deleteQuery.eq('updated_at', product.updated_at);
    const { data: deletedProduct, error } = await deleteQuery.select('id').maybeSingle();
    if (error) throw error;
    if (!deletedProduct) throw new Error('The product state changed while this action was running. Refresh and try again.');

    // Delete the database row first so a concurrent reference cannot leave a
    // live product without its files. Storage cleanup is best-effort after the
    // row is gone; an orphaned managed prefix is safer than deleting assets
    // while the product deletion is rejected.
    try {
      await removeStoragePrefix(admin, PUBLIC_BUCKET, `products/${product.id}/public`);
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
