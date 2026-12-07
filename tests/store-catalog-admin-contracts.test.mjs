import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('catalog CRUD uses authenticated admin authorization and a server-only service client', async () => {
  const admin = await source('src/lib/store/admin.ts');
  const productActions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const salesActions = await source('src/app/admin/(dashboard)/store/sales-page-actions.ts');

  assert.match(admin, /authClient\.auth\.getUser\(\)/);
  assert.match(admin, /authClient[\s\S]*?\.from\('admins'\)[\s\S]*?\.eq\('id', data\.user\.id\)/);
  assert.match(admin, /createAdminClient\(\)/);
  assert.match(admin, /export async function requireCatalogAdmin/);
  assert.match(productActions, /requireCatalogAdmin\(\)/);
  assert.match(productActions, /export async function saveProduct/);
  assert.match(productActions, /\.from\('store_products'\)\.insert/);
  assert.match(productActions, /\.from\('store_products'\)\.update\(payload\)/);
  assert.match(productActions, /export async function setProductStatus/);
  assert.match(productActions, /export async function deleteProduct/);
  assert.match(salesActions, /requireCatalogAdmin\(\)/);
  assert.match(salesActions, /export async function saveSalesPage/);
  assert.match(salesActions, /export async function setSalesPageStatus/);
  assert.match(salesActions, /export async function deleteSalesPage/);
});

test('catalog publishing requires a verified buyer delivery while full commerce rechecks the same boundary', async () => {
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const form = await source('src/components/admin/store/product-form.tsx');

  assert.match(actions, /if \(status === 'published'\)/);
  assert.match(actions, /assertProductCanRemainPublished/);
  assert.match(actions, /requireBuyerDelivery: true/);
  assert.match(actions, /Every buyer-only file needs a private object path/);
  assert.match(actions, /status, published_at/);
  assert.match(form, /Show on store/);
  assert.match(form, /Hide from store/);
});

test('catalog-admin asset uploads use the existing managed Storage boundary without enabling checkout', async () => {
  const route = await source('src/app/api/admin/store/assets/route.ts');
  const intent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  const complete = await source('src/app/api/admin/store/assets/complete/route.ts');
  const uploader = await source('src/components/admin/store/asset-upload.tsx');
  const editor = await source('src/components/admin/store/delivery-items-editor.tsx');
  const productPage = await source('src/app/admin/(dashboard)/store/products/[id]/page.tsx');

  assert.match(route, /if \(!isStoreCatalogAdminEnabled\(\)\) return storeCatalogAdminDisabledResponse\(\);/);
  assert.match(route, /requireCatalogAdmin/);
  assert.match(route, /admin\.storage\.from\(PUBLIC_BUCKET\)\.upload/);
  assert.match(route, /file\.size > MAX_PUBLIC_ASSET_BYTES/);
  assert.match(route, /PUBLIC_MIME\.has\(file\.type\)/);
  assert.match(route, /products\/\$\{product\.id\}\/public\/\$\{randomUUID\(\)\}/);
  assert.match(route, /isManagedProductPath/);
  assert.doesNotMatch(route, /requireStoreAdmin/);
  assert.match(intent, /if \(!isStoreCatalogAdminEnabled\(\)\) return storeCatalogAdminDisabledResponse\(\);/);
  assert.match(intent, /requireCatalogAdmin/);
  assert.match(intent, /createSignedUploadUrl/);
  assert.match(intent, /!PRIVATE_MIME\.has\(mimeType\)/);
  assert.match(intent, /sizeBytes > MAX_PRIVATE_DELIVERY_BYTES/);
  assert.match(intent, /PRIVATE_BUCKET/);
  assert.match(intent, /if \(deliveryItemId\)/);
  assert.match(intent, /\.eq\('product_id', product\.id\)/);
  assert.match(complete, /verifyAssetUploadIntent/);
  assert.match(complete, /\.info\(intent\.path\)/);
  assert.match(complete, /if \(intent\.deliveryItemId\)/);
  assert.doesNotMatch(complete, /\.update\(\{ object_path: intent\.path/);
  assert.match(complete, /isManagedProductPath/);
  assert.doesNotMatch(intent, /requireStoreAdmin/);
  assert.doesNotMatch(complete, /requireStoreAdmin/);
  assert.match(uploader, /Public cover image/);
  assert.doesNotMatch(uploader, /upload-intent/);
  assert.doesNotMatch(uploader, /uploadToSignedUrl/);
  assert.match(uploader, /readUploadResponse/);
  assert.doesNotMatch(uploader, /allowPrivateDelivery/);
  assert.match(uploader, /buyer-only files are uploaded from their delivery item row/i);
  assert.match(editor, /type="file"/);
  assert.match(editor, /upload-intent/);
  assert.match(editor, /uploadToSignedUrl/);
  assert.match(editor, /mime_type: completed\.mime_type/);
  assert.match(editor, /size_bytes: String\(completed\.size_bytes\)/);
  assert.match(editor, /delivery_item_id: item\?\.id \?\? null/);
  assert.doesNotMatch(editor, /products\/guide\/file\.pdf/);
  const form = await source('src/components/admin/store/product-form.tsx');
  assert.match(form, /ProductImagesEditor/);
  assert.match(form, /DeliveryItemsEditor/);
  assert.doesNotMatch(productPage, /StoreAssetUpload/);
});

test('saving a draft with a newly uploaded buyer-only file carries verified object metadata into the delivery row', async () => {
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const editor = await source('src/components/admin/store/delivery-items-editor.tsx');
  const form = await source('src/components/admin/store/product-form.tsx');

  assert.match(editor, /delivery_item_id: item\?\.id \?\? null/);
  assert.match(editor, /object_path: completed\.path/);
  assert.match(editor, /mime_type: completed\.mime_type/);
  assert.match(editor, /size_bytes: String\(completed\.size_bytes\)/);
  assert.match(actions, /if \(deliveryItems && existingProductId\) deliveryItems = await hydratePrivateDeliveryItems/);
  assert.match(actions, /admin\.storage\.from\(PRIVATE_BUCKET\)\.info\(item\.object_path\)/);
  assert.match(actions, /status: 'draft'/);
  assert.match(actions, /created_by: user\.id/);
  assert.match(actions, /\.from\('store_product_delivery_items'\)\.insert\(finalDeliveryRows\.map/);
  assert.match(form, /useActionState\(saveProduct/);
});

test('saving an existing published product with a newly uploaded buyer-only file rechecks Storage before replacing delivery rows', async () => {
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const form = await source('src/components/admin/store/product-form.tsx');

  assert.match(actions, /existingProduct\.status === 'published'/);
  assert.match(actions, /await assertProductCanRemainPublished/);
  assert.match(actions, /await hydratePrivateDeliveryItems\(admin, existingProductId, deliveryItems\)/);
  assert.match(actions, /private object was not found/);
  assert.match(actions, /return \{ ok: false, message: errorMessage\(error\) \}/);
  assert.match(form, /role=\{saveState\.ok \? 'status' : 'alert'\}/);
  assert.match(form, /Save failed:/);
});

test('only published database products and sales pages feed production public routes', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const sales = await source('src/lib/store/sales.ts');
  const storePage = await source('src/app/store/page.tsx');
  const productPage = await source('src/app/p/[slug]/page.tsx');
  const salesPage = await source('src/app/s/[slug]/page.tsx');

  assert.match(commerce, /\.from\('store_products'\)[\s\S]*?\.eq\('status', 'published'\)/);
  assert.match(sales, /publishedOnly/);
  assert.match(sales, /pageQuery = pageQuery\.eq\('status', 'published'\)/);
  assert.match(storePage, /getPublishedStoreProducts\(\)/);
  assert.match(storePage, /isStorePreviewFallbackAllowed/);
  assert.match(productPage, /getPublishedStoreProduct\(slug\)/);
  assert.match(productPage, /PurchasesComingSoonState/);
  assert.match(salesPage, /getPublishedSalesPage\(slug\)/);
  assert.match(salesPage, /Purchases coming soon/);
});

test('checkout, order, entitlement and download surfaces remain behind full Store access', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const checkout = await source('src/app/checkout/page.tsx');
  const checkoutApi = await source('src/app/api/store/checkout/create-order/route.ts');
  const downloadApi = await source('src/app/api/store/download/route.ts');
  const ordersPage = await source('src/app/admin/(dashboard)/store/orders/page.tsx');
  const couponsPage = await source('src/app/admin/(dashboard)/store/coupons/page.tsx');
  const states = await source('src/components/store/store-status-state.tsx');

  assert.match(feature, /export function isStoreEnabled/);
  assert.match(checkout, /PurchasesComingSoonState/);
  assert.match(checkoutApi, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\);/);
  assert.match(downloadApi, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\);/);
  assert.match(ordersPage, /if \(!isStoreEnabled\(\)\) return <StoreDisabledState \/>/);
  assert.match(couponsPage, /if \(!isStoreEnabled\(\)\) return <StoreDisabledState \/>/);
  assert.match(states, /Purchases coming soon/);
});
