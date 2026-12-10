import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

function withoutSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, '');
}

test('guest claim pepper is an independent runtime secret with an unchanged 32-character minimum', async () => {
  const security = await source('src/lib/store/security.ts');
  const checkoutRoute = await source('src/app/api/store/checkout/create-order/route.ts');

  assert.match(security, /process\.env\.STORE_GUEST_CLAIM_PEPPER/);
  assert.match(security, /GUEST_CLAIM_PEPPER_MIN_LENGTH = 32/);
  assert.match(security, /pepper\.length >= GUEST_CLAIM_PEPPER_MIN_LENGTH/);
  assert.match(security, /pepper\.length < GUEST_CLAIM_PEPPER_MIN_LENGTH/);
  assert.match(security, /createHmac\('sha256', getPepper\(\)\)/);
  assert.doesNotMatch(security, /RAZORPAY_WEBHOOK_SECRET/);
  assert.match(security, /configured: Boolean\(pepper\)/);
  assert.match(security, /meetsMinimumLength/);
  assert.match(checkoutRoute, /getGuestClaimPepperDiagnostics\(\)/);
  assert.doesNotMatch(checkoutRoute, /STORE_GUEST_CLAIM_PEPPER\s*\}/);
});

test('checkout idempotency clock repair is a minimal forward-only timestamptz migration', async () => {
  const migration = await source('supabase/migrations/0019_fix_checkout_idempotency_clock.sql');
  const sql = withoutSqlComments(migration);

  assert.match(sql, /begin;[\s\S]*create or replace function public\.store_claim_checkout_idempotency\(/i);
  assert.match(sql, /v_now timestamptz := now\(\);/);
  assert.match(sql, /expires_at\s*\n\s*\)\s*\n\s*values \([\s\S]*v_now \+ make_interval\(secs => p_ttl_seconds\)/i);
  assert.match(sql, /current_row\.expires_at <= v_now/);
  assert.match(sql, /set expires_at = v_now \+ make_interval\(secs => p_ttl_seconds\),[\s\S]*created_at = v_now/i);
  assert.doesNotMatch(sql, /current_time/);
  assert.match(sql, /returns table \(state text, order_id uuid\)/i);
  assert.match(sql, /revoke all on function public\.store_claim_checkout_idempotency\(text, text, text, integer\)/i);
  assert.match(sql, /grant execute on function public\.store_claim_checkout_idempotency\(text, text, text, integer\) to service_role/i);
  assert.match(sql, /commit;\s*$/i);
  assert.doesNotMatch(sql, /drop table|truncate|delete from|alter table/i);
});

test('the remote clock evidence distinguishes the already-repaired limiter from the still-broken checkout claim function', async () => {
  const limiterMigration = await source('supabase/migrations/0017_fix_guest_claim_rate_limit_clock.sql');
  const checkoutMigration = await source('supabase/migrations/0019_fix_checkout_idempotency_clock.sql');

  assert.match(limiterMigration, /v_now timestamptz/);
  assert.match(limiterMigration, /store_consume_guest_claim_rate_limit/);
  assert.match(checkoutMigration, /store_claim_checkout_idempotency/);
  assert.match(checkoutMigration, /v_now timestamptz/);
});

test('customer name validation remains server-authoritative and the field is mapped unchanged end to end', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const route = await source('src/app/api/store/checkout/create-order/route.ts');
  const client = await source('src/components/store/checkout-client.tsx');

  assert.match(commerce, /typeof value !== 'string'/);
  assert.match(commerce, /value\.trim\(\)\.replace\(\/\\s\+\/g, ' '\)/);
  assert.match(commerce, /name\.length < 2 \|\| name\.length > 100/);
  assert.match(route, /customerName: body\.customerName/);
  assert.match(route, /Enter your full name \(2–100 characters\)\./);
  assert.match(client, /const \[customerName, setCustomerName\] = useState\(''\)/);
  assert.match(client, /customerName,/);
  assert.match(client, /value=\{customerName\}/);
  assert.match(client, /minLength=\{2\} maxLength=\{100\}/);
  assert.doesNotMatch(commerce, /customerName.*slice|customerName.*substring/);
});

test('Admin Store Overview does not report purchases as coming soon when the full Store gate is enabled', async () => {
  const overview = await source('src/app/admin/(dashboard)/store/page.tsx');

  assert.match(overview, /isStoreCatalogAdminEnabled, isStoreEnabled/);
  assert.match(overview, /const purchasesEnabled = isStoreEnabled\(\)/);
  assert.match(overview, /purchasesEnabled \? '[^']*verified buyers can check out'/);
  assert.match(overview, /purchasesEnabled \? \(/);
  assert.match(overview, /Purchases enabled/);
  assert.match(overview, /PurchasesComingSoonState compact/);
});

test('Preview catalog access requires an explicit second opt-in and never enables full commerce', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const env = await source('.env.example');

  assert.match(feature, /STORE_CATALOG_ENABLED === 'true' && process\.env\.VERCEL_ENV === 'production'/);
  assert.match(feature, /STORE_PREVIEW_CATALOG_ENABLED === 'true'/);
  assert.match(feature, /process\.env\.VERCEL_ENV === 'preview'/);
  assert.match(env, /^STORE_PREVIEW_CATALOG_ENABLED=false$/m);
  assert.match(feature, /getRazorpayMode\(\) === 'live'/);
});

test('staging Test commerce reuses persisted checkout and exposes only authorized PDF or HTTPS delivery', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const env = await source('.env.example');
  const commerce = await source('src/lib/store/commerce.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');
  const checkout = await source('src/app/checkout/page.tsx');
  const client = await source('src/components/store/checkout-client.tsx');
  const success = await source('src/app/checkout/success/page.tsx');
  const library = await source('src/app/my-purchases/page.tsx');
  const download = await source('src/app/api/store/download/route.ts');

  assert.match(feature, /export function isStoreTestCommerceEnabled/);
  assert.match(feature, /STORE_TEST_COMMERCE_ENABLED !== 'true'/);
  assert.match(feature, /STORE_ENABLED !== 'false' \|\| process\.env\.VERCEL_ENV !== 'preview'/);
  assert.match(feature, /getRazorpayMode\(\) === 'test'/);
  assert.match(feature, /process\.env\.STORE_PRIVATE_BUCKET !== 'store-private'/);
  assert.match(env, /^STORE_TEST_COMMERCE_ENABLED=false$/m);
  assert.match(commerce, /isStoreTestCommerceEnabled\(\)/);
  assert.match(commerce, /RAZORPAY_TEST_PRODUCT_SLUG/);
  assert.match(commerce, /RAZORPAY_TEST_PRODUCT_PRICE_PAISE/);
  assert.match(webhook, /if \(!isStoreEnabled\(\)\) return storeDisabledResponse\(\)/);
  assert.doesNotMatch(webhook, /if \(process\.env\.STORE_ENABLED !== 'true'\) return storeDisabledResponse\(\)/);
  assert.match(webhook, /config\.mode !== 'live' && !isStoreTestCommerceEnabled\(\)/);
  assert.match(webhook, /fetchRazorpayPayment\(entity\.id\)/);
  assert.match(webhook, /payment\.status !== 'captured'/);
  assert.match(checkout, /testMode=\{testModeEligible \|\| isStoreTestCommerceEnabled\(\)\}/);
  assert.match(client, /const isPersistedCheckout = apiBase === '\/api\/store\/checkout'/);
  assert.match(client, /JSON\.stringify\(isPersistedCheckout \?/);
  assert.match(client, /isPersistedCheckout && verification\.localOrderId/);
  assert.match(client, /router\.push\(`\/checkout\/success\?order=/);
  assert.match(success, /\.in\('item_type', \['file', 'link'\]\)/);
  assert.match(success, /item\.itemType === 'link'/);
  assert.match(library, /item\.item_type === 'link'/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
  assert.match(download, /isHttpsUrl\(item\.external_url\)/);
});
