import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function source(relativePath) {
  return readFile(path.join(repoRoot, relativePath), 'utf8');
}

test('Razorpay mode validation covers prefixes, Production and HTTPS requirements without credential logging', async () => {
  const razorpay = await source('src/lib/store/razorpay.ts');
  const feature = await source('src/lib/store/feature.ts');
  const testEnvironment = await source('src/lib/store/test-environment.ts');

  assert.match(razorpay, /export type RazorpayMode = 'test' \| 'live'/);
  assert.match(razorpay, /RAZORPAY_MODE must be exactly/);
  assert.match(razorpay, /mode === 'live' \? 'rzp_live_' : 'rzp_test_'/);
  assert.match(razorpay, /Razorpay Live Mode is allowed only on a Vercel Production deployment/);
  assert.match(razorpay, /Razorpay Live Mode requires an HTTPS NEXT_PUBLIC_SITE_URL/);
  assert.match(razorpay, /Razorpay server environment variables are not configured/);
  assert.match(razorpay, /Razorpay ConfigDiagnostics|Diagnostics are deliberately presence-only/);
  assert.doesNotMatch(razorpay, /keyIdPrefix|keySecretLength/);
  assert.match(feature, /process\.env\.STORE_ENABLED !== 'true'/);
  assert.match(feature, /getRazorpayMode\(\) === 'live'/);
  assert.match(feature, /isRazorpayConfigValid\(\)/);
  assert.match(testEnvironment, /RAZORPAY_MODE=test/);
  assert.match(testEnvironment, /isRazorpayConfigValid\(\)/);
  assert.match(testEnvironment, /unavailable in Live Mode/);
});

test('anonymous customer checkout treats Supabase missing-session as a guest while preserving other auth errors', async () => {
  const commerce = await source('src/lib/store/commerce.ts');

  assert.match(commerce, /error\.name === 'AuthSessionMissingError'/);
  assert.match(commerce, /if \(error && !isMissingAuthSession\(error\)\) throw error/);
  assert.match(commerce, /return data\.user/);
});

test('checkout and webhook pin customer commerce to validated Live Mode while preserving the isolated Test flow', async () => {
  const commerce = await source('src/lib/store/commerce.ts');
  const createOrder = await source('src/app/api/store/checkout/create-order/route.ts');
  const webhook = await source('src/app/api/webhooks/razorpay/route.ts');
  const client = await source('src/components/store/checkout-client.tsx');
  const checkoutPage = await source('src/app/checkout/page.tsx');

  assert.match(commerce, /getRazorpayConfig\(\)/);
  assert.match(commerce, /Customer checkout requires RAZORPAY_MODE=live/);
  assert.match(commerce, /normalizeCustomerName/);
  assert.match(commerce, /normalizeIndianPhone/);
  assert.match(commerce, /customer_name: customerName/);
  assert.match(commerce, /customer_phone: customerPhone/);
  assert.match(createOrder, /customerName\?: string/);
  assert.match(createOrder, /customerPhone\?: string/);
  assert.match(createOrder, /customerName: body\.customerName/);
  assert.match(createOrder, /customerPhone: body\.customerPhone/);
  assert.match(webhook, /getRazorpayConfig\(\)/);
  assert.match(webhook, /Razorpay webhook processing requires RAZORPAY_MODE=live/);
  assert.match(webhook, /request\.text\(\)/);
  assert.match(client, /api\/store\/test-payment/);
  assert.match(client, /apiBase = '\/api\/store\/test-payment'/);
  assert.match(client, /customerName/);
  assert.match(client, /customerPhone/);
  assert.match(client, /pattern="\[6-9\]\[0-9\]\{9\}"/);
  assert.match(client, /Idempotency-Key/);
  assert.match(checkoutPage, /apiBase=\{testModeEligible \? '\/api\/store\/test-payment' : '\/api\/store\/checkout'\}/);
});

test('customer fields are migrated forward-only and visible in the admin order view', async () => {
  const migration = await source('supabase/migrations/0018_store_customer_checkout_fields.sql');
  const adminOrder = await source('src/app/admin/(dashboard)/store/orders/[id]/page.tsx');
  const client = await source('src/components/store/checkout-client.tsx');

  assert.match(migration, /add column if not exists customer_name/);
  assert.match(migration, /add column if not exists customer_phone/);
  assert.match(migration, /customer_name_check/);
  assert.match(migration, /customer_phone_check/);
  assert.match(migration, /\^\[6-9\]\[0-9\]\{9\}\$/);
  assert.match(adminOrder, /customer_name/);
  assert.match(adminOrder, /customer_phone/);
  assert.match(adminOrder, /Name not captured/);
  assert.match(adminOrder, /Phone not captured/);
  assert.match(client, /Full name/);
  assert.match(client, /Indian mobile number/);
});

test('verified payment opens an immediate success/download surface and keeps guest resend recovery available', async () => {
  const verify = await source('src/app/api/store/checkout/verify/route.ts');
  const guest = await source('src/lib/store/guest.ts');
  const success = await source('src/app/checkout/success/page.tsx');
  const download = await source('src/app/api/store/download/route.ts');
  const claimForm = await source('src/components/store/guest-claim-form.tsx');

  assert.match(verify, /createVerifiedGuestSession/);
  assert.match(verify, /response\.cookies\.set/);
  assert.match(verify, /localOrderId: result\.orderId/);
  assert.match(guest, /store_guest_claim_sessions/);
  assert.match(success, /Payment verified/);
  assert.match(success, /api\/store\/download\?item=/);
  assert.match(success, /GuestClaimForm/);
  assert.match(success, /store_product_access/);
  assert.match(success, /store_entitlements/);
  assert.match(download, /createSignedUrl\(item\.object_path, 300\)/);
  assert.match(claimForm, /api\/store\/guest\/request-claim/);
});
