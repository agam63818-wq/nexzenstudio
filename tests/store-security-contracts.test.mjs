import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('checkout verification is provider-backed and does not trust browser amounts', async () => {
  const route = await source('src/app/api/store/checkout/verify/route.ts');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(route, /fetchRazorpayPayment\(paymentId\)/);
  assert.match(route, /payment\.status !== 'captured'/);
  assert.match(commerce, /Number\(order\.total_paise\) !== input\.amountPaise/);
  assert.match(commerce, /order\.currency !== input\.currency/);
  assert.match(commerce, /store_entitlements/);
});

test('Razorpay webhook verification uses the raw request body and supports failure events', async () => {
  const route = await source('src/app/api/webhooks/razorpay/route.ts');

  assert.match(route, /await request\.text\(\)/);
  assert.match(route, /hmacSha256Hex\(webhookSecret, rawBody\)/);
  assert.match(route, /payload\.event === 'payment\.captured'/);
  assert.match(route, /payload\.event === 'payment\.failed'/);
  assert.match(route, /payload\.event === 'refund\.created' \|\| payload\.event === 'refund\.processed'/);
});

test('prepared commerce schema includes idempotency, payment, refund and entitlement controls', async () => {
  const catalog = await source('supabase/migrations/0011_store_catalog.sql');
  const access = await source('supabase/migrations/0013_store_access_storage.sql');
  const payments = await source('supabase/migrations/0014_store_payments_entitlements.sql');

  for (const table of [
    'store_products',
    'store_product_components',
    'store_product_delivery_items',
  ]) assert.match(catalog, new RegExp(`create table ${table}`));

  for (const table of [
    'store_customers',
    'store_product_access',
    'store_guest_claim_tokens',
    'store_guest_claim_sessions',
    'store_guest_claim_rate_limits',
  ]) assert.match(access, new RegExp(`create table ${table}`));

  for (const table of [
    'store_orders',
    'store_order_items',
    'store_payments',
    'store_refunds',
    'store_payment_events',
    'store_entitlements',
  ]) assert.match(payments, new RegExp(`create table ${table}`));

  assert.match(payments, /provider_event_id text not null unique/);
  assert.match(payments, /grant_key text not null unique/);
  assert.match(payments, /store_order_items are immutable/);
  assert.match(payments, /status in \('created', 'processed', 'failed'\)/);
});

test('paid delivery is server-gated and private storage is not directly buyer-readable', async () => {
  const download = await source('src/app/api/store/download/route.ts');
  const upload = await source('src/app/api/admin/store/assets/route.ts');
  const access = await source('supabase/migrations/0013_store_access_storage.sql');

  assert.match(download, /\.eq\('access_mode', 'buyer_only'\)/);
  assert.match(download, /\.eq\('status', 'active'\)/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
  assert.match(download, /privateBucket === 'store-public'/);
  assert.match(upload, /data\.access_mode !== 'buyer_only'/);
  assert.match(upload, /privateBucket === 'store-public'/);
  assert.match(access, /values \(\s*'store-private',\s*'store-private',\s*false/s);
  assert.match(access, /There is intentionally no direct buyer SELECT policy for the private/);
});

test('guest claims hash tokens, enforce expiry, consume once, and use an HTTP-only session cookie', async () => {
  const security = await source('src/lib/store/security.ts');
  const guest = await source('src/lib/store/guest.ts');
  const claimRoute = await source('src/app/api/store/guest/claim/route.ts');

  assert.match(security, /createHmac\('sha256', getPepper\(\)\)/);
  assert.match(security, /randomBytes\(bytes\)/);
  assert.match(guest, /\.is\('consumed_at', null\)/);
  assert.match(guest, /\.gt\('expires_at', now\)/);
  assert.match(guest, /session_hash: hashOpaqueToken\(rawSession\)/);
  assert.match(claimRoute, /httpOnly: true/);
  assert.match(claimRoute, /sameSite: 'lax'/);
});

test('real provider, database, refund and Storage integration remains explicitly staging-only', { skip: 'Requires reconciled staging schema, Razorpay test credentials, Resend and private Storage.' }, () => {});
test('captured and failed payment attempts for one Razorpay order', { skip: 'Requires a live Razorpay test order and database fixtures.' }, () => {});
test('refund.created to refund.processed lifecycle and retry recovery', { skip: 'Requires Razorpay refund webhooks and database fixtures.' }, () => {});
test('bundle grant, duplicate grant, full refund and entitlement recomputation', { skip: 'Requires seeded bundle products, payment rows and database fixtures.' }, () => {});
test('guest claim delivery, expiry, single-use session and account linking', { skip: 'Requires Supabase Auth, Resend and database fixtures.' }, () => {});
