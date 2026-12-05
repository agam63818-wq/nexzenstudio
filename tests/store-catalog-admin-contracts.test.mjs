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

test('catalog publishing does not require private delivery while full commerce retains its stricter policy', async () => {
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const form = await source('src/components/admin/store/product-form.tsx');

  assert.match(actions, /if \(status === 'published'\)/);
  assert.match(actions, /assertProductCanRemainPublished/);
  assert.match(actions, /requireBuyerDelivery: isStoreEnabled\(\)/);
  assert.match(actions, /Every buyer-only file needs a private object path/);
  assert.match(actions, /status, published_at/);
  assert.match(form, /Restore as draft/);
});

test('catalog-admin asset uploads use the existing managed Storage boundary without enabling checkout', async () => {
  const route = await source('src/app/api/admin/store/assets/route.ts');
  const intent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  const complete = await source('src/app/api/admin/store/assets/complete/route.ts');
  const uploader = await source('src/components/admin/store/asset-upload.tsx');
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
  assert.match(intent, /\.eq\('product_id', product\.id\)/);
  assert.match(complete, /verifyAssetUploadIntent/);
  assert.match(complete, /\.info\(intent\.path\)/);
  assert.match(complete, /\.update\(\{ object_path: intent\.path/);
  assert.match(complete, /isManagedProductPath/);
  assert.doesNotMatch(intent, /requireStoreAdmin/);
  assert.doesNotMatch(complete, /requireStoreAdmin/);
  assert.match(uploader, /Public cover image/);
  assert.match(uploader, /upload-intent/);
  assert.match(uploader, /uploadToSignedUrl/);
  assert.match(uploader, /readUploadResponse/);
  assert.doesNotMatch(uploader, /response\.json\(\)/);
  assert.match(uploader, /allowPrivateDelivery/);
  assert.match(uploader, /buyer-only delivery files/);
  assert.match(productPage, /allowPrivateDelivery=\{isStoreCatalogAdminEnabled\(\) && !isTestCheckoutConfigured\(\)\}/);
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
