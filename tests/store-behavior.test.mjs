import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCouponDiscount,
  isManagedProductPath,
  selectSalesPageProducts,
} from '../src/lib/store/rules.ts';

test('coupon math floors percentage discounts, enforces minimums, and never creates a zero-value order', () => {
  const percent = { discount_type: 'percent', discount_value: 15, min_subtotal_paise: 1_000 };
  assert.equal(calculateCouponDiscount(percent, 999), 0);
  assert.equal(calculateCouponDiscount(percent, 1_001), 150);
  assert.equal(calculateCouponDiscount(percent, 1_999), 299);
  assert.equal(calculateCouponDiscount({ ...percent, discount_value: 100 }, 1_001), 0);
  assert.equal(calculateCouponDiscount({ discount_type: 'fixed', discount_value: 500, min_subtotal_paise: 0 }, 1_000), 500);
  assert.equal(calculateCouponDiscount({ discount_type: 'fixed', discount_value: 5_000, min_subtotal_paise: 0 }, 1_000), 0);
});

test('sales-page product selection excludes unrelated published catalog items', () => {
  const products = [
    { slug: 'unrelated-featured', title: 'Unrelated' },
    { slug: 'linked-product', title: 'Linked' },
    { slug: 'second-linked-product', title: 'Second linked' },
  ];
  assert.deepEqual(
    selectSalesPageProducts(products, ['linked-product', 'linked-product', 'missing-product']),
    [{ slug: 'linked-product', title: 'Linked' }],
  );
});

test('managed asset paths require the exact product-scoped prefix and reject traversal', () => {
  assert.equal(isManagedProductPath('products/product-a/public/cover.png', 'product-a', 'public'), true);
  assert.equal(isManagedProductPath('products/product-a/private/file.pdf', 'product-a', 'private'), true);
  assert.equal(isManagedProductPath('products/product-ab/private/file.pdf', 'product-a', 'private'), false);
  assert.equal(isManagedProductPath('products/product-a/private/../other.pdf', 'product-a', 'private'), false);
  assert.equal(isManagedProductPath('/products/product-a/private/file.pdf', 'product-a', 'private'), false);
  assert.equal(isManagedProductPath('products/product-a/private/', 'product-a', 'private'), false);
});

test('production source binds idempotency before mutable coupon redemption checks', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/lib/store/commerce.ts', import.meta.url), 'utf8');
  const claim = source.indexOf("admin.rpc('store_claim_checkout_idempotency'");
  const priorUse = source.indexOf("store_coupon_redemptions");
  assert.ok(claim >= 0, 'checkout must claim idempotency');
  assert.ok(priorUse >= 0, 'checkout must check coupon reuse');
  assert.ok(claim < priorUse, 'a coupon retry must be able to return the existing idempotent order');
});

test('published sales pages pass only explicitly linked products to their renderer', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/app/s/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(source, /selectSalesPageProducts/);
  assert.match(source, /block\.type === 'product_grid' \? block\.productSlugs : \[\]/);
});

test('public catalog supports text search in addition to category filtering', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/components/store/store-catalog-browser.tsx', import.meta.url), 'utf8');
  assert.match(source, /type="search"/);
  assert.match(source, /setQuery/);
  assert.match(source, /product\.shortDescription/);
  assert.match(source, /product\.tags/);
});

test('guest claim requests do not create arbitrary customer rows or reveal linked accounts', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/lib/store/guest.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /ensureCustomer\(/);
  assert.match(source, /select\('id,user_id,customer_type'\)/);
  assert.match(source, /if \(!customer \|\| customer\.user_id \|\| customer\.customer_type !== 'guest'\) return/);
});
