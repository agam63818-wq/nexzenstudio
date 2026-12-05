import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('Test Mode uses the existing Supabase project and a server-only confirmed-email allowlist', async () => {
  const feature = await source('src/lib/store/feature.ts');
  const environment = await source('src/lib/store/test-environment.ts');
  const payment = await source('src/lib/store/test-payment.ts');
  const env = await source('.env.example');
  const runbook = await source('docs/razorpay-test-mode-runbook.md');

  assert.match(feature, /process\.env\.STORE_ENABLED === 'true'/);
  assert.match(environment, /STORE_TEST_BUYER_EMAILS/);
  assert.match(environment, /isTestBuyerEmailAllowed/);
  assert.doesNotMatch(environment, /STORE_TEST_SUPABASE|STORE_PRODUCTION_SUPABASE|project ref|separate/i);
  assert.match(payment, /createClient\(\)/);
  assert.match(payment, /email_confirmed_at/);
  assert.match(payment, /isTestBuyerEmailAllowed\(email\)/);
  assert.match(env, /^STORE_TEST_CHECKOUT_ENABLED=false$/m);
  assert.match(env, /^STORE_TEST_BUYER_EMAILS=/m);
  assert.match(env, /^STORE_TEST_CHECKOUT_SIGNING_SECRET=/m);
  assert.doesNotMatch(env, /STORE_TEST_SUPABASE|STORE_PRODUCTION_SUPABASE/);
  assert.match(runbook, /same existing Supabase project/);
  assert.match(runbook, /No second Supabase project/);
});

test('Test payment-only checkout is limited to the approved ₹60 product and cannot create Production commerce state', async () => {
  const payment = await source('src/lib/store/test-payment.ts');
  const razorpay = await source('src/lib/store/razorpay.ts');
  const client = await source('src/components/store/checkout-client.tsx');
  const productPage = await source('src/app/p/[slug]/page.tsx');
  const checkoutPage = await source('src/app/checkout/page.tsx');
  const createOrder = await source('src/app/api/store/test-payment/create-order/route.ts');
  const verify = await source('src/app/api/store/test-payment/verify/route.ts');
  const failed = await source('src/app/api/store/test-payment/failed/route.ts');
  const cancelled = await source('src/app/api/store/test-payment/cancelled/route.ts');

  assert.match(razorpay, /RAZORPAY_TEST_PRODUCT_SLUG = 'kaggle-free-tpu-setup-guide'/);
  assert.match(razorpay, /RAZORPAY_TEST_PRODUCT_PRICE_PAISE = 6000/);
  assert.match(payment, /getApprovedProduct/);
  assert.match(payment, /price_paise\) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE/);
  assert.ok(payment.includes('hmacSha256Hex(keySecret, `${order.id}|${input.paymentId}`)'));
  assert.match(payment, /payment\.status !== 'captured'/);
  assert.match(payment, /payment\.status !== 'failed'/);
  assert.match(payment, /persisted: false/);
  assert.doesNotMatch(payment, /store_orders|store_payments|store_entitlements|store_product_access|grantEntitlement|\.insert\(|\.update\(|\.rpc\(/);
  for (const route of [createOrder, verify, failed, cancelled]) {
    assert.match(route, /isTestPaymentConfigurationReady/);
    assert.doesNotMatch(route, /store_orders|store_entitlements|grantEntitlement|download/);
  }
  assert.match(createOrder, /createTestPaymentOrder/);
  assert.match(verify, /verifyTestPayment/);
  assert.match(failed, /inspectFailedTestPayment/);
  assert.match(cancelled, /inspectCancelledTestOrder/);
  assert.match(client, /Razorpay Test Mode/);
  assert.match(client, /test-payment/);
  assert.match(client, /No Supabase commerce record or entitlement was created/);
  assert.match(client, /cancelled/);
  assert.match(client, /payment\.failed/);
  assert.match(productPage, /testModeEligible/);
  assert.match(checkoutPage, /isAuthorizedTestBuyer/);
  assert.doesNotMatch(client, /RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|keySecret/);
});
