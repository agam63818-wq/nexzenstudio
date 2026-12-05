import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

async function filesUnder(relativePath, suffix) {
  const root = path.join(repoRoot, relativePath);
  const result = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(suffix)) result.push(path.relative(repoRoot, full));
    }
  }
  await walk(root);
  return result.sort();
}

test('full Store is disabled by default while catalog-only production access stays separately gated', async () => {
  const env = await source('.env.example');
  const feature = await source('src/lib/store/feature.ts');
  const vercel = await source('vercel.json');
  assert.match(env, /^STORE_ENABLED=false$/m);
  assert.match(env, /^STORE_CATALOG_ENABLED=false$/m);
  assert.match(feature, /process\.env\.STORE_ENABLED === 'true'/);
  assert.match(feature, /process\.env\.STORE_CATALOG_ENABLED === 'true' && process\.env\.VERCEL_ENV === 'production'/);
  assert.match(vercel, /STORE_CATALOG_ENABLED/);

  const catalogPages = [
    'src/app/store/page.tsx',
    'src/app/p/[slug]/page.tsx',
    'src/app/s/[slug]/page.tsx',
  ];
  for (const file of catalogPages) {
    const text = await source(file);
    assert.match(text, /isPublicStoreEnabled/);
    assert.match(text, /dynamic = 'force-dynamic'/, `${file} must evaluate the catalog gate at request time`);
    assert.match(text, /if \(!isPublicStoreEnabled\(\)\) return <StoreDisabledState \/>/, `${file} must stop before data access when catalog access is disabled`);
  }
  for (const file of ['src/app/checkout/page.tsx', 'src/app/my-purchases/page.tsx']) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /dynamic = 'force-dynamic'/, `${file} must evaluate the full Store gate at request time`);
    assert.match(text, /StoreDisabledState/);
  }
  for (const file of ['src/app/p/[slug]/page.tsx', 'src/app/s/[slug]/page.tsx']) {
    assert.match(await source(file), /if \(!isPublicStoreEnabled\(\)\) return \{ title: 'Digital Store unavailable'(, robots: \{ index: false, follow: false \})? \};/);
  }
});

test('catalog-only production access leaves purchase, payment and buyer-delivery APIs behind the full Store gate while admin asset uploads remain available', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const checkout = await source('src/app/checkout/page.tsx');
  const product = await source('src/app/p/[slug]/page.tsx');
  const sales = await source('src/app/s/[slug]/page.tsx');
  const states = await source('src/components/store/store-status-state.tsx');

  assert.match(feature, /isStoreCatalogEnabled/);
  assert.match(checkout, /isStoreCatalogEnabled\(\) \? <PurchasesComingSoonState \/> : <StoreDisabledState \/>/);
  assert.match(product, /const purchasesEnabled = isStoreEnabled\(\)/);
  assert.match(product, /PurchasesComingSoonState/);
  assert.match(sales, /purchaseEnabled/);
  assert.match(sales, /Purchases coming soon/);
  assert.match(states, /Purchases coming soon/);

  const routes = [
    ...(await filesUnder('src/app/api/store', 'route.ts')),
    'src/app/api/webhooks/razorpay/route.ts',
  ];
  const productionRoutes = routes.filter((file) => !file.includes('/api/store/test/'));
  for (const file of [...new Set(productionRoutes)]) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\);/, `${file} must remain blocked in catalog-only mode`);
  }
  const testRoutes = routes.filter((file) => file.includes('/api/store/test/'));
  assert.ok(testRoutes.length > 0, 'explicit Test routes must exist');
  for (const file of testRoutes) {
    const text = await source(file);
    assert.match(text, /isTestCheckoutConfigured|requireTestBuyerOrResponse|requireTestCatalogAdmin/);
  }

  const assets = await source('src/app/api/admin/store/assets/route.ts');
  const uploadIntent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  const uploadComplete = await source('src/app/api/admin/store/assets/complete/route.ts');
  assert.match(assets, /isStoreCatalogAdminEnabled/);
  assert.match(assets, /requireCatalogAdmin/);
  assert.doesNotMatch(assets, /requireStoreAdmin/);
  for (const route of [uploadIntent, uploadComplete]) {
    assert.match(route, /isStoreCatalogAdminEnabled/);
    assert.match(route, /requireCatalogAdmin/);
    assert.doesNotMatch(route, /isStoreEnabled/);
    assert.doesNotMatch(route, /requireStoreAdmin/);
  }
});

test('every Store API and webhook has a first-line full Store disabled response', async () => {
  const routes = [
    ...(await filesUnder('src/app/api/store', 'route.ts')),
    'src/app/api/webhooks/razorpay/route.ts',
  ];
  const productionRoutes = routes.filter((file) => !file.includes('/api/store/test/'));
  for (const file of [...new Set(productionRoutes)]) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\);/, `${file} must gate before request processing`);
  }
  const testRoutes = routes.filter((file) => file.includes('/api/store/test/'));
  assert.ok(testRoutes.length > 0, 'explicit Test routes must exist');
  for (const file of testRoutes) {
    const text = await source(file);
    assert.match(text, /isTestCheckoutConfigured|requireTestBuyerOrResponse|requireTestCatalogAdmin/, `${file} must use the Test authorization/configuration boundary`);
    assert.doesNotMatch(text, /from ['\"]@\/lib\/supabase\/admin['\"]/, `${file} must not import the Production admin client`);
    assert.match(text, /createTestAdminClient|requireTestBuyerOrResponse|testStoreDisabledResponse/, `${file} must use an explicit Test client or Test gate`);
  }

  const assets = await source('src/app/api/admin/store/assets/route.ts');
  assert.match(assets, /if \(!isStoreCatalogAdminEnabled\(\)\) return storeCatalogAdminDisabledResponse\(\);/);
  assert.match(assets, /const \{ adminClient: admin \} = await requireCatalogAdmin\(\)/);
  assert.doesNotMatch(assets, /storeDisabledResponse/);
});

test('catalog administration is available independently while commerce administration stays full-Store gated', async () => {
  const catalogPages = [
    'src/app/admin/(dashboard)/store/page.tsx',
    'src/app/admin/(dashboard)/store/products/page.tsx',
    'src/app/admin/(dashboard)/store/products/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/products/new/page.tsx',
    'src/app/admin/(dashboard)/store/pages/page.tsx',
    'src/app/admin/(dashboard)/store/pages/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/pages/new/page.tsx',
    'src/app/admin/(dashboard)/store/templates/page.tsx',
  ];
  for (const file of catalogPages) {
    const text = await source(file);
    assert.match(text, /isStoreCatalogAdminEnabled/);
    assert.match(text, /dynamic = 'force-dynamic'/, `${file} must evaluate catalog access at request time`);
    assert.match(text, /if \(!isStoreCatalogAdminEnabled\(\)\) return <StoreDisabledState \/>/, `${file} must fail closed when catalog administration is disabled`);
  }

  const commercePages = [
    'src/app/admin/(dashboard)/store/analytics/page.tsx',
    'src/app/admin/(dashboard)/store/coupons/page.tsx',
    'src/app/admin/(dashboard)/store/design/page.tsx',
    'src/app/admin/(dashboard)/store/orders/page.tsx',
    'src/app/admin/(dashboard)/store/orders/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/settings/page.tsx',
  ];
  for (const file of commercePages) {
    const text = await source(file);
    assert.match(text, /isStoreEnabled/);
    assert.match(text, /if \(!isStoreEnabled\(\)\) return <StoreDisabledState \/>/, `${file} must stay unavailable in catalog-only mode`);
  }

  const layout = await source('src/app/admin/(dashboard)/store/layout.tsx');
  assert.match(layout, /isStoreCatalogAdminEnabled/);
  assert.match(layout, /if \(!isStoreCatalogAdminEnabled\(\)\) return <StoreDisabledState \/>/);

  for (const file of [
    'src/app/admin/(dashboard)/store/page.tsx',
    'src/app/admin/(dashboard)/store/products/page.tsx',
    'src/app/admin/(dashboard)/store/pages/page.tsx',
    'src/app/admin/(dashboard)/store/products/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/pages/[id]/page.tsx',
    'src/app/admin/(dashboard)/store/pages/new/page.tsx',
  ]) {
    assert.match(await source(file), /isStorePreviewFallbackAllowed/, `${file} must scope any mock admin fallback to Preview`);
  }

  const admin = await source('src/lib/store/admin.ts');
  assert.match(admin, /if \(!isStoreEnabled\(\)\) throw new Error\(STORE_DISABLED_MESSAGE\)/);
  assert.match(admin, /export async function requireCatalogAdmin/);
  assert.match(admin, /isStoreCatalogAdminEnabled/);

  const catalogActions = [
    'src/app/admin/(dashboard)/store/product-actions.ts',
    'src/app/admin/(dashboard)/store/sales-page-actions.ts',
  ];
  for (const file of catalogActions) assert.match(await source(file), /requireCatalogAdmin\(\)/, `${file} must use catalog authorization`);

  const commerceActions = [
    'src/app/admin/(dashboard)/store/access-actions.ts',
    'src/app/admin/(dashboard)/store/coupon-actions.ts',
    'src/app/admin/(dashboard)/store/refund-actions.ts',
    'src/app/admin/(dashboard)/store/settings-actions.ts',
  ];
  for (const file of commerceActions) assert.match(await source(file), /requireStoreAdmin\(\)/, `${file} must remain behind full Store authorization`);
});

test('Razorpay is hard-pinned to Test Mode and rejects live or mismatched keys before provider work', async () => {
  const env = await source('.env.example');
  const config = await source('src/lib/store/razorpay.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');
  const runbook = await source('docs/razorpay-test-mode-runbook.md');

  assert.match(env, /^RAZORPAY_MODE=test$/m);
  assert.match(config, /export type RazorpayMode = 'test';/);
  assert.match(config, /new Set<RazorpayMode>\(\['test'\]\)/);
  assert.match(config, /\|\| 'test'/);
  assert.match(config, /RAZORPAY_MODE must be test in this release/);
  assert.match(config, /const expectedPrefix = 'rzp_test_'/);
  assert.doesNotMatch(config, /rzp_live_/);
  assert.doesNotMatch(config, /mode === 'live'/);
  assert.match(commerce, /Validate the mode\/key pair before any customer/);
  assert.match(webhook, /getRazorpayConfig\(\)/);
  assert.match(webhook, /status: 503/);
  assert.match(runbook, /server rejects `RAZORPAY_MODE=live`/);
  assert.match(runbook, /RAZORPAY_KEY_SECRET/);
  assert.match(runbook, /RAZORPAY_WEBHOOK_SECRET/);
});
