import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('sales-page checkout context is carried from page links and revalidated on the server', async () => {
  const card = await source('src/components/store/product-card.tsx');
  const salesPage = await source('src/app/s/[slug]/page.tsx');
  const section = await source('src/components/store/sales-page-section.tsx');
  const checkoutPage = await source('src/app/checkout/page.tsx');
  const checkoutClient = await source('src/components/store/checkout-client.tsx');
  const route = await source('src/app/api/store/checkout/create-order/route.ts');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(card, /sales_page=/);
  assert.match(salesPage, /salesPageSlug=\{page\.slug\}/);
  assert.match(section, /salesPageSlug\?: string/);
  assert.match(section, /salesPageSlug=\{salesPageSlug\}/);
  assert.match(checkoutPage, /sales_page\?: string/);
  assert.match(checkoutPage, /getPublishedSalesPage\(salesPageSlug\)/);
  assert.match(checkoutPage, /This sales page is no longer published/);
  assert.match(checkoutPage, /!salesPageSlug/);
  assert.match(checkoutClient, /api\/store\/test-payment/);
  assert.doesNotMatch(checkoutClient, /salesPageSlug/);
  assert.match(route, /salesPageSlug\?: string/);
  assert.match(route, /salesPageSlug: body\.salesPageSlug/);
  assert.match(commerce, /if \(salesPageSlug\) \{/);
  assert.match(commerce, /\.eq\('slug', salesPageSlug\)/);
  assert.match(commerce, /page\.status !== 'published'/);
  assert.match(commerce, /block_type === 'product_grid'/);
  assert.match(commerce, /One or more products are no longer available through this sales page/);
});

test('direct product checkout remains independent while archived products are rejected everywhere', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const productPage = await source('src/app/p/[slug]/page.tsx');
  const checkoutPage = await source('src/app/checkout/page.tsx');
  const productActions = await source('src/app/admin/(dashboard)/store/product-actions.ts');

  assert.match(commerce, /\.from\('store_products'\)[\s\S]*?\.in\('slug', \[\.\.\.requested\.keys\(\)\]\)[\s\S]*?\.eq\('status', 'published'\)/);
  assert.match(productPage, /href=\{`\/checkout\?product=\$\{encodeURIComponent\(displayProduct\.slug\)\}`\}/);
  assert.match(checkoutPage, /const backHref = salesPageSlug \?/);
  assert.ok(checkoutPage.includes(": slug ? `/p/"));
  assert.match(productActions, /status === 'published'/);
  assert.match(productActions, /Archive the published product before deleting it/);
});

test('sales-page publication validates all linked products without affecting unrelated pages', async () => {
  const actions = await source('src/app/admin/(dashboard)/store/sales-page-actions.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(actions, /assertSalesPageCanPublish/);
  assert.match(actions, /\.eq\('page_id', pageId\)/);
  assert.match(actions, /Every sales-page product must be published before the page can go live/);
  assert.match(migration, /block_row->>'block_type' = 'product_grid'/);
  assert.match(migration, /A product collection block must contain at least one published product/);
});
