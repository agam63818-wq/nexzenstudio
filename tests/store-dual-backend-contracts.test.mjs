import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('Production Supabase configuration remains the browser/Auth boundary and Test configuration is server-only', async () => {
  const admin = await source('src/lib/supabase/admin.ts');
  const browser = await source('src/lib/supabase/client.ts');
  const server = await source('src/lib/supabase/server.ts');
  const testAdmin = await source('src/lib/supabase/test-admin.ts');
  const environment = await source('src/lib/store/test-environment.ts');
  const env = await source('.env.example');

  assert.match(admin, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(admin, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(browser, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(server, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(testAdmin, /STORE_TEST_SUPABASE_URL/);
  assert.match(testAdmin, /STORE_TEST_SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(testAdmin, /server-only/);
  assert.match(environment, /testRef !== productionRef/);
  assert.match(environment, /STORE_TEST_CHECKOUT_ENABLED === 'true'/);
  assert.match(environment, /mode === 'test'/);
  assert.match(env, /^STORE_TEST_SUPABASE_URL=/m);
  assert.match(env, /^STORE_TEST_SUPABASE_SERVICE_ROLE_KEY=/m);
  assert.match(env, /^STORE_TEST_CHECKOUT_ENABLED=false$/m);
  assert.match(env, /^STORE_ENABLED=false$/m);
});

test('every Test commerce route selects the isolated client and rechecks the Production Auth allowlist', async () => {
  const files = [
    'src/app/api/store/test/checkout/create-order/route.ts',
    'src/app/api/store/test/checkout/verify/route.ts',
    'src/app/api/store/test/checkout/failed/route.ts',
    'src/app/api/store/test/checkout/cancelled/route.ts',
    'src/app/api/store/test/entitlements/settle/route.ts',
    'src/app/api/store/test/webhook/razorpay/route.ts',
    'src/app/api/store/test/download/route.ts',
  ];
  for (const file of files) {
    const text = await source(file);
    assert.doesNotMatch(text, /@\/lib\/supabase\/admin/);
    assert.match(text, /createTestAdminClient|requireTestBuyerOrResponse|isTestCheckoutConfigured/);
  }
  const access = await source('src/lib/store/test-access.ts');
  assert.match(access, /auth\.getUser/);
  assert.match(access, /email_confirmed_at/);
  assert.match(access, /isTestBuyerEmailAllowed/);
  assert.match(access, /store_test_customer_identities/);
  assert.match(access, /user_id: null/);
  assert.match(access, /productionUser\.id/);
  assert.doesNotMatch(access, /(?<!production_)user_id:\s*productionUser\.id/);
});

test('Test checkout, settlement and download are product-scoped, private and short-lived', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const checkout = await source('src/components/store/checkout-client.tsx');
  const download = await source('src/app/api/store/test/download/route.ts');
  const uploadIntent = await source('src/app/api/admin/store/test/assets/upload-intent/route.ts');
  const uploadComplete = await source('src/app/api/admin/store/test/assets/complete/route.ts');
  const migration = await source('supabase/migrations/0017_test_customer_identity_mapping.sql');
  const cancelled = await source('supabase/migrations/0018_store_cancelled_attempts.sql');

  assert.match(commerce, /context\?\.admin/);
  assert.match(commerce, /context\?\.testCustomerId/);
  assert.match(commerce, /markCancelledCheckout/);
  assert.match(checkout, /apiBase = '\/api\/store\/checkout'/);
  assert.match(checkout, /\$\{apiBase\}\/cancelled/);
  assert.match(download, /kaggle-free-tpu-setup-guide/);
  assert.match(download, /PRIVATE_MIME/);
  assert.match(download, /MAX_PRIVATE_DELIVERY_BYTES/);
  assert.match(download, /isManagedProductPath/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
  assert.match(uploadIntent, /STORE_TEST_SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(uploadIntent, /createSignedUploadUrl/);
  assert.match(uploadComplete, /verifyAssetUploadIntent\(body\?\.upload_intent, secret\)/);
  assert.match(uploadComplete, /\.info\(intent\.path\)/);
  assert.match(migration, /production_user_id uuid not null unique/);
  assert.match(migration, /user_id/); // The comment documents why the Test customer FK is not used.
  assert.match(cancelled, /store_record_cancelled_attempt/);
  assert.match(cancelled, /checkout\.cancelled/);
});
