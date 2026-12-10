import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('captured payment settlement is provider-backed, amount-bound, and atomic with entitlement grants', async () => {
  const verifyRoute = await source('src/app/api/store/checkout/verify/route.ts');
  const webhookRoute = await source('src/app/api/webhooks/razorpay/route.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const razorpay = await source('src/lib/store/razorpay.ts');
  const security = await source('src/lib/store/security.ts');
  const client = await source('src/components/store/checkout-client.tsx');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(verifyRoute, /createAdminClient\(\)/);
  assert.match(verifyRoute, /\.from\('store_orders'\)/);
  assert.match(verifyRoute, /\.eq\('id', localOrderId\)/);
  assert.match(verifyRoute, /localOrder\.provider_order_id !== submittedProviderOrderId/);
  assert.match(verifyRoute, /hmacSha256Hex\(secret, `\$\{originalProviderOrderId\}\|\$\{paymentId\}`\)/);
  assert.match(verifyRoute, /fetchRazorpayPayment\(paymentId\)/);
  assert.match(verifyRoute, /payment\.order_id !== originalProviderOrderId/);
  assert.match(verifyRoute, /payment\.status !== 'captured'/);
  assert.match(verifyRoute, /Number\(payment\.amount\) !== Number\(localOrder\.total_paise\)/);
  assert.match(verifyRoute, /payment\.currency !== localOrder\.currency/);
  assert.match(security, /left\.length !== right\.length/);
  assert.match(security, /left\.length % 2 !== 0/);
  assert.match(client, /key: order\.keyId/);
  assert.doesNotMatch(client, /keySecret|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET/);
  assert.match(razorpay, /export type RazorpayMode = 'test' \| 'live'/);
  assert.match(razorpay, /const expectedPrefix = mode === 'live' \? 'rzp_live_' : 'rzp_test_'/);
  assert.match(razorpay, /VERCEL_ENV !== 'production'/);
  assert.match(commerce, /getRazorpayConfig/);
  assert.match(commerce, /customer_name: customerName/);
  assert.match(commerce, /customer_phone: customerPhone/);
  assert.match(webhookRoute, /getRazorpayConfig\(\)/);
  assert.match(commerce, /Number\(order\.total_paise\) !== input\.amountPaise/);
  assert.match(commerce, /order\.currency !== input\.currency/);
  assert.match(commerce, /store_settle_captured_payment/);
  assert.match(migration, /create or replace function public\.store_settle_captured_payment/);
  assert.match(migration, /store_grant_entitlement\(/);
  assert.match(migration, /set status = 'paid'/);
  assert.match(webhookRoute, /payload\.event === 'payment\.captured'/);
});

test('one Razorpay order supports multiple payment attempts without provider-order uniqueness', async () => {
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  const payments = await source('supabase/migrations/0014_store_payments_entitlements.sql');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(migration, /expected exactly one store_payments_order_id_provider_order_id_key constraint/);
  assert.match(migration, /drop constraint store_payments_order_id_provider_order_id_key/);
  assert.match(migration, /store_payments_order_provider_idx/);
  assert.match(payments, /provider_payment_id text unique/);
  assert.match(commerce, /store_record_failed_payment/);
  assert.match(migration, /create or replace function public\.store_record_failed_payment/);
  assert.match(commerce, /store_settle_captured_payment/);
  assert.match(migration, /old\.status = 'failed' and new\.status in \('paid', 'cancelled'\)/);
});

test('refund created, processed, failed, duplicate and cumulative-refund paths are state guarded', async () => {
  const route = await source('src/app/api/webhooks/razorpay/route.ts');
  const commerce = await source('src/lib/store/commerce.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(route, /payload\.event === 'refund\.created' \|\| payload\.event === 'refund\.processed' \|\| payload\.event === 'refund\.failed'/);
  assert.match(commerce, /status: 'created' \| 'processed' \| 'failed'/);
  assert.match(commerce, /store_record_refund_event/);
  assert.match(migration, /p_status not in \('created', 'processed', 'failed'\)/);
  assert.match(migration, /Cumulative refunds exceed payment amount/);
  assert.match(migration, /old\.status = 'created' and new\.status in \('processed', 'failed'\)/);
  assert.match(migration, /old\.status = 'failed' and new\.status = 'processed'/);
  assert.match(migration, /status = 'refunded'/);
});

test('entitlement and derived access changes are atomic and download requires both records', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const download = await source('src/app/api/store/download/route.ts');
  const adminActions = await source('src/app/admin/(dashboard)/store/access-actions.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(migration, /create or replace function public\.store_grant_entitlement/);
  assert.match(migration, /create or replace function public\.store_revoke_entitlement/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(commerce, /admin\.rpc\('store_grant_entitlement'/);
  assert.match(adminActions, /admin\.rpc\('store_revoke_entitlement'/);
  assert.match(download, /store_entitlements/);
  assert.match(download, /\.eq\('status', 'active'\)/);
});

test('paid delivery remains server-gated and private storage is not directly buyer-readable', async () => {
  const download = await source('src/app/api/store/download/route.ts');
  const intent = await source('src/app/api/admin/store/assets/upload-intent/route.ts');
  const complete = await source('src/app/api/admin/store/assets/complete/route.ts');
  const access = await source('supabase/migrations/0013_store_access_storage.sql');
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(download, /\.eq\('access_mode', 'buyer_only'\)/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
  assert.match(download, /privateBucket !== PRIVATE_BUCKET/);
  assert.match(intent, /deliveryItem\.access_mode !== 'buyer_only'/);
  assert.match(commerce, /assertPurchasableDelivery/);
  assert.match(commerce, /PRIVATE_BUCKET\)\.info\(item\.object_path\)/);
  assert.match(commerce, /isManagedProductPath\(item\.object_path, product\.id, 'private'\)/);
  assert.match(intent, /configuredPrivateBucket !== PRIVATE_BUCKET/);
  assert.match(complete, /objectInfoError \|\| !objectInfo/);
  assert.match(complete, /actualSize !== intent\.sizeBytes/);
  assert.match(complete, /actualMime !== intent\.mimeType/);
  assert.match(complete, /PRIVATE_BUCKET/);
  assert.match(access, /values \(\s*'store-private',\s*'store-private',\s*false/s);
  assert.match(access, /There is intentionally no direct buyer SELECT policy for the private/);
});

test('public preview rendering does not label preview rows as paid library delivery', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const product = await source('src/app/p/[slug]/page.tsx');
  const viewer = await source('src/components/store/delivery-item-viewer.tsx');

  assert.match(commerce, /\.eq\('access_mode', 'public_preview'\)/);
  assert.match(product, /publicPreview=\{isLiveProduct && previewItems\.length > 0\}/);
  assert.match(viewer, /Public preview/);
  assert.match(viewer, /after verified access/);
});

test('bundle components are snapshotted at checkout and later bundle edits cannot mutate the snapshot', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');

  assert.match(migration, /create table public\.store_order_item_components/);
  assert.match(migration, /store_order_item_components are immutable/);
  assert.match(migration, /before update or delete on (?:public\.)?store_order_item_components/);
  assert.match(commerce, /store_order_item_components/);
  assert.match(commerce, /immutable bundle component snapshot/);
  assert.match(commerce, /product_kind_snapshot !== 'bundle'/);
});

test('checkout idempotency and rate limiting are server-enforced and bound before provider order creation', async () => {
  const route = await source('src/app/api/store/checkout/create-order/route.ts');
  const checkout = await source('src/lib/store/commerce.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  const client = await source('src/components/store/checkout-client.tsx');

  assert.match(route, /request\.headers\.get\('idempotency-key'\)/);
  assert.match(route, /rateLimitKey/);
  assert.match(checkout, /validateIdempotencyKey/);
  assert.match(checkout, /store_consume_guest_claim_rate_limit/);
  assert.match(checkout, /store_claim_checkout_idempotency/);
  assert.match(checkout, /store_bind_checkout_idempotency/);
  assert.match(checkout, /bound !== true/);
  assert.match(migration, /primary key \(identity_hash, idempotency_key\)/);
  assert.match(migration, /'in_progress'/);
  assert.match(client, /api\/store\/test-payment/);
  assert.match(client, /Idempotency-Key/);
  assert.doesNotMatch(client, /couponCode/);
});

test('guest claim GET is scanner-safe; only an explicit POST consumes a token and creates a session', async () => {
  const security = await source('src/lib/store/security.ts');
  const guest = await source('src/lib/store/guest.ts');
  const claimRoute = await source('src/app/api/store/guest/claim/route.ts');
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  const getStart = claimRoute.indexOf('export async function GET');
  const postStart = claimRoute.indexOf('export async function POST');
  const getSection = claimRoute.slice(getStart, postStart);

  assert.doesNotMatch(getSection, /consumeGuestClaim/);
  assert.match(getSection, /<form method="post" action="\/api\/store\/guest\/claim">/);
  assert.match(claimRoute, /request\.formData\(\)/);
  assert.match(claimRoute, /status: 303/);
  assert.match(security, /createHmac\('sha256', getPepper\(\)\)/);
  assert.match(security, /randomBytes\(bytes\)/);
  assert.match(claimRoute, /httpOnly: true/);
  assert.match(claimRoute, /sameSite: 'lax'/);
  assert.match(guest, /store_consume_guest_claim/);
  assert.match(guest, /hashOpaqueToken\(rawToken\)/);
  assert.match(migration, /create or replace function public\.store_consume_guest_claim/);
  assert.match(migration, /consumed_at is null/);
});

test('buyer login, signup, email callback and safe return path are present', async () => {
  const page = await source('src/app/auth/login/page.tsx');
  const actions = await source('src/app/auth/actions.ts');
  const callback = await source('src/app/auth/callback/route.ts');

  assert.match(page, /Create account/);
  assert.match(page, /submitBuyerAuth/);
  assert.match(actions, /signUp\(/);
  assert.match(actions, /signInWithPassword/);
  assert.match(actions, /emailRedirectTo/);
  assert.match(actions, /startsWith\('\/'\)/);
  assert.match(callback, /exchangeCodeForSession/);
  assert.match(callback, /startsWith\('\/'\)/);
});

test('mock catalog fallback is Preview-only and cannot activate in Production; sitemap never emits mocks in production', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const storePage = await source('src/app/store/page.tsx');
  const productPage = await source('src/app/p/[slug]/page.tsx');
  const salesPage = await source('src/app/s/[slug]/page.tsx');
  const sitemap = await source('src/app/sitemap.ts');
  const envExample = await source('.env.example');

  assert.match(commerce, /process\.env\.VERCEL_ENV === 'preview'/);
  assert.match(commerce, /STORE_ALLOW_MOCK_FALLBACK === 'true'/);
  assert.doesNotMatch(commerce, /process\.env\.NODE_ENV !== 'production'/);
  assert.match(storePage, /isStorePreviewFallbackAllowed/);
  assert.match(productPage, /isStorePreviewFallbackAllowed/);
  assert.match(salesPage, /isStorePreviewFallbackAllowed/);
  assert.match(sitemap, /allowPreviewFallback/);
  assert.match(sitemap, /return allowPreviewFallback \? null : \[\]/);
  assert.match(envExample, /STORE_ALLOW_MOCK_FALLBACK=false/);
});

test('order, payment and refund transitions are monotonic and the sales-page replacement is transactional', async () => {
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  const salesActions = await source('src/app/admin/(dashboard)/store/sales-page-actions.ts');

  assert.match(migration, /create or replace function public\.store_enforce_monotonic_commerce_state/);
  assert.match(migration, /store_orders_monotonic_state/);
  assert.match(migration, /store_payments_monotonic_state/);
  assert.match(migration, /store_refunds_monotonic_state/);
  assert.match(migration, /Invalid order status transition/);
  assert.match(migration, /Invalid payment status transition/);
  assert.match(migration, /Invalid refund status transition/);
  assert.match(migration, /create or replace function public\.store_replace_sales_page_blocks/);
  assert.match(migration, /delete from public.store_sales_page_blocks where page_id = p_page_id/);
  assert.match(salesActions, /admin\.rpc\('store_replace_sales_page_blocks'/);
  assert.doesNotMatch(salesActions, /from\('store_sales_page_blocks'\)\.delete\(\)/);
});

test('prepared commerce migration is staging-gated and contains no credential values', async () => {
  const migration = await source('supabase/migrations/0015_store_commerce_hardening.sql');
  const envExample = await source('.env.example');

  assert.match(migration, /PREPARED FOR STAGING ONLY/);
  assert.match(migration, /unresolved 0009 gap/);
  assert.doesNotMatch(migration, /RAZORPAY_KEY_SECRET\s*=/);
  assert.doesNotMatch(migration, /SUPABASE_SERVICE_ROLE_KEY\s*=/);
  assert.match(envExample, /STORE_ENABLED=false/);
  assert.match(envExample, /RAZORPAY_MODE=test/);
  assert.match(envExample, /RAZORPAY_KEY_ID=rzp_test_key_id/);
  assert.match(envExample, /RAZORPAY_KEY_SECRET=server-only-razorpay-secret/);
  assert.match(envExample, /RAZORPAY_WEBHOOK_SECRET=server-only-webhook-secret/);
});

test('Store SECURITY DEFINER functions use a locked search path, qualified objects, and least-privilege EXECUTE grants', async () => {
  const expected = [
    ['supabase/migrations/0013_store_access_storage.sql', 'store_consume_guest_claim_rate_limit', 'text, integer, integer'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_claim_checkout_idempotency', 'text, text, text, integer'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_bind_checkout_idempotency', 'text, text, text, uuid'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_grant_entitlement', 'uuid, uuid, uuid, uuid, text, text, text, uuid, text, text, text, text, jsonb'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_record_failed_payment', 'text, text, text, text, bigint, text'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_settle_captured_payment', 'text, text, text, text, bigint, text, boolean, jsonb'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_revoke_entitlement', 'uuid, uuid, text'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_record_refund_event', 'text, text, bigint, text'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_consume_guest_claim', 'text, text, timestamptz'],
    ['supabase/migrations/0015_store_commerce_hardening.sql', 'store_replace_sales_page_blocks', 'uuid, jsonb'],
    ['supabase/migrations/0016_store_operations.sql', 'store_release_coupon_reservation', 'uuid'],
    ['supabase/migrations/0016_store_operations.sql', 'store_reserve_coupon', 'text, uuid, uuid, bigint, bigint'],
    ['supabase/migrations/0016_store_operations.sql', 'store_release_coupon_after_failed_order', ''],
  ];
  const allStoreFiles = [
    'supabase/migrations/0011_store_catalog.sql',
    'supabase/migrations/0012_store_sales_pages.sql',
    'supabase/migrations/0013_store_access_storage.sql',
    'supabase/migrations/0014_store_payments_entitlements.sql',
    'supabase/migrations/0015_store_commerce_hardening.sql',
    'supabase/migrations/0016_store_operations.sql',
  ];
  const loaded = new Map();
  for (const file of allStoreFiles) loaded.set(file, await source(file));

  const expectedDefinersByFile = new Map();
  for (const [file, name] of expected) {
    if (!expectedDefinersByFile.has(file)) expectedDefinersByFile.set(file, []);
    expectedDefinersByFile.get(file).push(name);
  }
  for (const file of allStoreFiles) {
    const sql = loaded.get(file);
    const actualDefiners = [];
    for (const match of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)\s*\(/gi)) {
      const headerEnd = sql.indexOf('as $$', match.index);
      assert.notEqual(headerEnd, -1, `Could not parse function ${match[1]} in ${file}`);
      if (/security\s+definer/i.test(sql.slice(match.index, headerEnd))) actualDefiners.push(match[1]);
    }
    assert.deepEqual(
      actualDefiners.sort(),
      [...(expectedDefinersByFile.get(file) ?? [])].sort(),
      `${file} contains an unexpected SECURITY DEFINER function`,
    );
  }

  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const functionPart = (sql, name) => {
    const start = sql.search(new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+public\\.${name}\\s*\\(`, 'i'));
    assert.notEqual(start, -1, `Missing schema-qualified function ${name}`);
    const bodyStart = sql.indexOf('as $$', start);
    const bodyEnd = sql.indexOf('$$;', bodyStart);
    assert.ok(bodyStart > start && bodyEnd > bodyStart, `Could not parse ${name}`);
    return { header: sql.slice(start, bodyStart), body: sql.slice(bodyStart + 5, bodyEnd) };
  };

  for (const [file, name, signature] of expected) {
    const sql = loaded.get(file);
    const { header, body } = functionPart(sql, name);
    assert.match(header, /security\s+definer/i, `${name} must remain SECURITY DEFINER`);
    assert.match(header, /set\s+search_path\s*=\s*pg_catalog,\s*public,\s*pg_temp/i, `${name} must pin search_path`);

    const withoutLiterals = body
      .replace(/--[^\n]*/g, '')
      .replace(/'(?:''|[^'])*'/g, "''");
    for (const match of withoutLiterals.matchAll(/\bstore_[a-z0-9_]+\b/gi)) {
      assert.equal(withoutLiterals[match.index - 1], '.', `${name} has an unqualified Store object: ${match[0]}`);
    }

    const qualifiedSignature = `public.${name}(${signature})`;
    const revoke = new RegExp(`revoke\\s+all\\s+on\\s+function\\s+${escapeRegex(qualifiedSignature)}\\s+from\\s+public,\\s+anon,\\s+authenticated;`, 'i');
    const grant = new RegExp(`grant\\s+execute\\s+on\\s+function\\s+${escapeRegex(qualifiedSignature)}\\s+to\\s+service_role;`, 'i');
    assert.match(sql, revoke, `${name} must revoke untrusted roles`);
    assert.match(sql, grant, `${name} must grant only service_role`);
    assert.doesNotMatch(sql, new RegExp(`grant\\s+execute\\s+on\\s+function\\s+${escapeRegex(qualifiedSignature)}\\s+to\\s+(?:public|anon|authenticated)`, 'i'));
  }

  const operations = loaded.get('supabase/migrations/0016_store_operations.sql');
  assert.match(operations, /for each row execute function public\.store_release_coupon_after_failed_order\(\)/);
});
test('real provider, database, refund and Storage integration remains explicitly staging-only', { skip: 'Requires reconciled staging schema, Razorpay test credentials, Resend and private Storage.' }, () => {});
test('captured and failed payment attempts for one Razorpay order', { skip: 'Requires an authorized Razorpay Test Mode order and database fixtures.' }, () => {});
test('refund.created to refund.processed lifecycle and retry recovery', { skip: 'Requires Razorpay refund webhooks and database fixtures.' }, () => {});
test('bundle grant, duplicate grant, full refund and entitlement recomputation', { skip: 'Requires seeded bundle products, payment rows and database fixtures.' }, () => {});
test('guest claim delivery, expiry, single-use session and account linking', { skip: 'Requires Supabase Auth, Resend and database fixtures.' }, () => {});
