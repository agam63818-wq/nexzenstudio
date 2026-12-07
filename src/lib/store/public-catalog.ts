import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { isManagedProductPath } from '@/lib/store/rules';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import {
  getPublishedStoreProducts,
  getPublicAssetUrl,
  storeProductToMockProduct,
  type StoreProductRecord,
} from '@/lib/store/commerce';
import { isPublicStoreEnabled } from '@/lib/store/feature';
import { isHttpsUrl } from '@/lib/store/url-policy';
import type { MockProduct } from '@/lib/store/mock-data';

/**
 * READ-ONLY helpers for the public storefront (homepage, store, search,
 * sitemap, product pages).
 *
 * They never write, never create orders and never touch pricing, payment,
 * entitlement or download authorisation. They only decide whether a published
 * product is safe to *show*: a product without a valid buyer-only delivery
 * configuration must not be presented as something a customer can buy.
 *
 * This mirrors the database and Storage checks in `assertPurchasableDelivery`
 * in commerce.ts (managed private path, allowed MIME type, size limits, verified
 * object metadata, non-empty text and valid HTTPS links).
 */

type DeliveryRow = {
  product_id: string;
  item_type: string;
  access_mode: string;
  object_path: string | null;
  external_url: string | null;
  text_content: string | null;
  mime_type: string | null;
  size_bytes: number | string | null;
};

function isValidBuyerUrl(value: unknown) {
  return isHttpsUrl(value);
}

function isValidBuyerItem(item: DeliveryRow, productId: string) {
  if (item.item_type === 'file') {
    const mime = String(item.mime_type ?? '').trim().toLowerCase();
    const size = Number(item.size_bytes);
    return Boolean(
      item.object_path
        && isManagedProductPath(item.object_path, productId, 'private')
        && PRIVATE_MIME.has(mime)
        && Number.isInteger(size)
        && size >= 1
        && size <= MAX_PRIVATE_DELIVERY_BYTES,
    );
  }
  if (item.item_type === 'text') return Boolean(item.text_content?.trim());
  if (item.item_type === 'link' || item.item_type === 'embed') return isValidBuyerUrl(item.external_url);
  return false;
}

async function hasVerifiedPrivateObject(admin: ReturnType<typeof createAdminClient>, item: DeliveryRow) {
  if (item.item_type !== 'file' || !item.object_path) return true;
  try {
    const { data, error } = await admin.storage.from(PRIVATE_BUCKET).info(item.object_path);
    return !error
      && Boolean(data)
      && Number(data.size) === Number(item.size_bytes)
      && String(data.contentType ?? '').trim().toLowerCase() === String(item.mime_type ?? '').trim().toLowerCase();
  } catch {
    return false;
  }
}

/** Product ids (from `ids`) that have at least one buyer-only item and no invalid one. */
async function productIdsWithValidDelivery(ids: string[]) {
  const valid = new Set<string>();
  if (!ids.length) return valid;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_product_delivery_items')
    .select('product_id,item_type,access_mode,object_path,external_url,text_content,mime_type,size_bytes')
    .in('product_id', ids);
  if (error) throw error;

  const byProduct = new Map<string, DeliveryRow[]>();
  for (const row of (data ?? []) as DeliveryRow[]) {
    if (row.access_mode !== 'buyer_only') continue;
    byProduct.set(row.product_id, [...(byProduct.get(row.product_id) ?? []), row]);
  }
  for (const id of ids) {
    const items = byProduct.get(id) ?? [];
    if (!items.length || !items.every((item) => isValidBuyerItem(item, id))) continue;
    const storageChecks = await Promise.all(items.map((item) => hasVerifiedPrivateObject(admin, item)));
    if (storageChecks.every(Boolean)) valid.add(id);
  }
  return valid;
}

/**
 * Keeps only products that are safe to present as purchasable. Bundles also
 * need every component to be published with a valid delivery, mirroring the
 * checkout-time requirement.
 */
export async function filterProductsWithValidDelivery(products: StoreProductRecord[]): Promise<StoreProductRecord[]> {
  if (!products.length) return [];
  const admin = createAdminClient();
  const bundleIds = products.filter((product) => product.product_kind === 'bundle').map((product) => product.id);

  const componentsByBundle = new Map<string, string[]>();
  const componentStatus = new Map<string, string>();
  if (bundleIds.length) {
    const { data: links, error } = await admin
      .from('store_product_components')
      .select('bundle_product_id,component_product_id')
      .in('bundle_product_id', bundleIds);
    if (error) throw error;
    for (const link of links ?? []) {
      componentsByBundle.set(link.bundle_product_id, [...(componentsByBundle.get(link.bundle_product_id) ?? []), link.component_product_id]);
    }
    const componentIds = [...new Set((links ?? []).map((link) => link.component_product_id as string))];
    if (componentIds.length) {
      const { data: components, error: componentError } = await admin.from('store_products').select('id,status').in('id', componentIds);
      if (componentError) throw componentError;
      for (const component of components ?? []) componentStatus.set(component.id, component.status);
    }
  }

  const allIds = [...new Set([...products.map((product) => product.id), ...[...componentsByBundle.values()].flat()])];
  const valid = await productIdsWithValidDelivery(allIds);

  return products.filter((product) => {
    if (!valid.has(product.id)) return false;
    if (product.product_kind !== 'bundle') return true;
    const components = componentsByBundle.get(product.id) ?? [];
    return components.length > 0 && components.every((id) => componentStatus.get(id) === 'published' && valid.has(id));
  });
}

export async function isProductDeliverable(product: StoreProductRecord) {
  return (await filterProductsWithValidDelivery([product])).length > 0;
}

export type PublicCatalogResult = { products: MockProduct[]; available: boolean };

/**
 * Homepage data: real published + deliverable products only. Never falls back
 * to mock data and never throws; on any problem the homepage shows a neutral
 * "being added" state instead of invented content.
 */
export async function getHomepageCatalog(): Promise<PublicCatalogResult> {
  if (!isPublicStoreEnabled()) return { products: [], available: false };
  try {
    const published = await getPublishedStoreProducts();
    const deliverable = await filterProductsWithValidDelivery(published);
    return {
      products: deliverable.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path))),
      available: true,
    };
  } catch (error) {
    console.error('[home] Public catalog could not be loaded:', error instanceof Error ? error.message : error);
    return { products: [], available: false };
  }
}
