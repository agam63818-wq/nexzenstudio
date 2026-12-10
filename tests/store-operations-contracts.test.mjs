import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('coupon pricing is server-authoritative, reserved atomically and released on failed orders', async () => {
  const migration = await source('supabase/migrations/0016_store_operations.sql');
  const commerce = await source('src/lib/store/commerce.ts');
  const checkout = await source('src/components/store/checkout-client.tsx');
  const action = await source('src/app/admin/(dashboard)/store/coupon-actions.ts');

  assert.match(migration, /create table public\.store_coupons/);
  assert.match(migration, /create table public\.store_coupon_redemptions/);
  assert.match(migration, /create or replace function public\.store_reserve_coupon/);
  assert.match(migration, /store_release_coupon_after_failed_order/);
  assert.match(migration, /max_redemptions/);
  assert.match(commerce, /calculateCouponDiscount/);
  assert.match(commerce, /store_reserve_coupon/);
  assert.match(commerce, /coupon_code_snapshot/);
  assert.match(checkout, /api\/store\/test-payment/);
  assert.match(checkout, /Idempotency-Key/);
  assert.match(checkout, /customerName/);
  assert.match(checkout, /customerPhone/);
  assert.doesNotMatch(checkout, /couponCode/);
  assert.match(action, /discountType/);
  assert.match(action, /store_coupons/);
});

test('delivery management stays structured and validates private delivery before publish', async () => {
  const editor = await source('src/components/admin/store/delivery-items-editor.tsx');
  const actions = await source('src/app/admin/(dashboard)/store/product-actions.ts');
  const download = await source('src/app/api/store/download/route.ts');

  assert.match(editor, /name="delivery_items_json"/);
  assert.match(editor, /Add delivery item/);
  assert.match(editor, /Technical storage details are checked automatically and stay hidden/);
  assert.doesNotMatch(editor, /Private object path/);
  assert.match(actions, /Every buyer-only file needs a private object path/);
  assert.match(actions, /Every buyer-only text item needs content/);
  assert.match(actions, /Every buyer-only link or embed needs a URL/);
  assert.match(actions, /assertProductCanRemainPublished/);
  assert.match(actions, /import \{ randomUUID \} from 'node:crypto'/);
  assert.match(actions, /const id = typeof row\.id === 'string' && row\.id\.trim\(\) \? row\.id : randomUUID\(\)/);
  assert.match(actions, /isManagedPrivatePath/);
  assert.match(actions, /removeStoragePrefix/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
});

test('order detail exposes provider attempts, refund controls and entitlement revocation without weakening admin checks', async () => {
  const detail = await source('src/app/admin/(dashboard)/store/orders/[id]/page.tsx');
  const refund = await source('src/app/admin/(dashboard)/store/refund-actions.ts');
  const access = await source('src/app/admin/(dashboard)/store/access-actions.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(detail, /RefundForm/);
  assert.match(detail, /RevokeEntitlementForm/);
  assert.match(refund, /createRazorpayRefund/);
  assert.match(refund, /remainingPaise/);
  assert.match(refund, /revokeEntitlementsForRefund/);
  assert.match(access, /requireStoreAdmin/);
  assert.match(access, /store_revoke_entitlement/);
  assert.match(migration, /old\.status = 'failed' and new\.status = 'verified'/);
});

test('sales-page templates and builder product selection stay on validated structured blocks', async () => {
  const builder = await source('src/components/admin/store/landing-page-builder-preview.tsx');
  const templates = await source('src/app/admin/(dashboard)/store/templates/page.tsx');
  const newPage = await source('src/app/admin/(dashboard)/store/pages/new/page.tsx');
  const sales = await source('src/app/admin/(dashboard)/store/sales-page-actions.ts');

  assert.match(builder, /Published products/);
  assert.match(builder, /productSlugs/);
  assert.match(builder, /`\/s\/\$\{encodeURIComponent\(slug\)\}`/);
  assert.match(templates, /Use template/);
  assert.match(newPage, /TEMPLATE_NAMES/);
  assert.match(sales, /Every sales-page product must be published/);
  assert.match(sales, /store_replace_sales_page_blocks/);
});

test('analytics and public share tracking do not become a payment or delivery dependency', async () => {
  const events = await source('src/app/api/store/events/route.ts');
  const tracker = await source('src/components/store/store-event-tracker.tsx');
  const analytics = await source('src/app/admin/(dashboard)/store/analytics/page.tsx');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(events, /eventType/);
  assert.match(events, /visitorHash/);
  assert.match(events, /status: 204/);
  assert.match(tracker, /keepalive: true/);
  assert.match(analytics, /last 30 days/);
  assert.match(commerce, /Purchase analytics event was not recorded/);
});

test('store polish keeps preview flows safe, recoverable and accessible across breakpoints', async () => {
  const catalog = await source('src/components/store/store-catalog-browser.tsx');
  const checkout = await source('src/app/checkout/page.tsx');
  const checkoutPreview = await source('src/components/store/checkout-preview.tsx');
  const states = await source('src/components/store/store-status-state.tsx');
  const commerce = await source('src/lib/store/commerce.ts');
  const supabaseAdmin = await source('src/lib/supabase/admin.ts');
  const formButton = await source('src/components/admin/store/store-form-button.tsx');
  const products = await source('src/app/admin/(dashboard)/store/products/page.tsx');
  const newProduct = await source('src/app/admin/(dashboard)/store/products/new/page.tsx');
  const pages = await source('src/app/admin/(dashboard)/store/pages/page.tsx');
  const productPreview = await source('src/components/admin/store/product-editor-preview.tsx');
  const builder = await source('src/components/admin/store/landing-page-builder-preview.tsx');
  const adminLayout = await source('src/app/admin/(dashboard)/layout.tsx');

  assert.match(catalog, /role="tablist"/);
  assert.match(catalog, /aria-selected/);
  assert.match(catalog, /aria-live="polite"/);
  assert.match(checkout, /CheckoutPreview/);
  assert.match(checkout, /isStorePreviewFallbackAllowed/);
  assert.match(checkoutPreview, /No payment data is collected in preview mode/);
  assert.doesNotMatch(checkoutPreview, /create-order|Razorpay Checkout/);
  assert.match(commerce, /process\.env\.VERCEL_ENV === 'preview'/);
  assert.match(commerce, /getStoreDataDiagnostic/);
  assert.match(supabaseAdmin, /Missing environment variables/);
  assert.match(states, /digital store is temporarily unavailable/i);
  assert.match(states, /Back to store/);
  assert.match(formButton, /useFormStatus/);
  assert.match(formButton, /aria-busy/);
  assert.match(formButton, /confirmMessage/);
  assert.match(products, /StoreActionNotice/);
  assert.match(newProduct, /Product creation is waiting for staging/);
  assert.match(newProduct, /storeReady/);
  assert.match(pages, /StoreActionNotice/);
  assert.match(productPreview, /Preview only/);
  assert.match(builder, /previewOnly/);
  assert.match(builder, /Changes stay local in this preview/);
  assert.match(adminLayout, /Orders & access/);
  assert.match(adminLayout, /Commerce analytics/);
  assert.match(adminLayout, /Store settings/);
});
