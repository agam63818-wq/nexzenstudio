import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('full Test Mode checkout fails closed unless the Supabase project is isolated and the buyer is allowlisted', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const environment = await source('src/lib/store/test-environment.ts');
  const env = await source('.env.example');
  const runbook = await source('docs/razorpay-test-mode-runbook.md');

  assert.match(feature, /process\.env\.STORE_ENABLED === 'true' && isIsolatedRazorpayTestEnvironment\(\)/);
  assert.match(environment, /STORE_TEST_SUPABASE_PROJECT_REF/);
  assert.match(environment, /STORE_PRODUCTION_SUPABASE_PROJECT_REF/);
  assert.match(environment, /currentProjectRef === testProjectRef/);
  assert.match(environment, /testProjectRef !== productionProjectRef/);
  assert.match(environment, /STORE_TEST_BUYER_EMAILS/);
  assert.match(environment, /mode === 'test'/);
  assert.match(env, /^STORE_TEST_SUPABASE_PROJECT_REF=/m);
  assert.match(env, /^STORE_PRODUCTION_SUPABASE_PROJECT_REF=/m);
  assert.match(env, /^STORE_TEST_BUYER_EMAILS=/m);
  assert.match(runbook, /shared production database is not an\s+acceptable staging target/);
});

test('Test Mode checkout is scoped to the ₹60 Kaggle guide and labels provider orders without exposing secrets', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const razorpay = await source('src/lib/store/razorpay.ts');
  const client = await source('src/components/store/checkout-client.tsx');
  const createOrder = await source('src/app/api/store/checkout/create-order/route.ts');

  assert.match(razorpay, /RAZORPAY_TEST_PRODUCT_SLUG = 'kaggle-free-tpu-setup-guide'/);
  assert.match(razorpay, /RAZORPAY_TEST_PRODUCT_PRICE_PAISE = 6000/);
  assert.match(commerce, /isIsolatedRazorpayTestEnvironment\(\)/);
  assert.match(commerce, /isTestBuyerEmailAllowed\(email\)/);
  assert.match(commerce, /testProduct\.slug !== RAZORPAY_TEST_PRODUCT_SLUG/);
  assert.match(commerce, /Number\(testProduct\.price_paise\) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE/);
  assert.match(commerce, /checkout_mode: razorpayConfig\.mode/);
  assert.match(commerce, /checkout_label: RAZORPAY_TEST_MODE_LABEL/);
  assert.match(client, /Razorpay Test Mode/);
  assert.match(client, /Test orders stay in the isolated Test Mode Store environment/);
  assert.doesNotMatch(client, /RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|keySecret/);
  assert.match(createOrder, /isStoreEnabled\(\)/);
});
