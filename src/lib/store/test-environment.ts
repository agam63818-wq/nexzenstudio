import 'server-only';

import { getRazorpayMode, isRazorpayConfigValid } from '@/lib/store/razorpay';

/**
 * Razorpay Test Mode remains an isolated payment-verification flow for
 * anonymous visitors. It reads the existing catalog and intentionally performs
 * no Supabase commerce write. Live Mode never enables this path, even when a
 * Test flag is accidentally copied into Production.
 */
export function isTestPaymentConfigurationReady() {
  if (process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true' || process.env.RAZORPAY_MODE?.trim().toLowerCase() !== 'test') return false;
  try {
    return getRazorpayMode() === 'test'
      && Boolean(process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET && process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length >= 32)
      && isRazorpayConfigValid();
  } catch {
    return false;
  }
}

export function getTestEnvironmentDiagnostic() {
  if (process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true') return 'Razorpay Test checkout is disabled by STORE_TEST_CHECKOUT_ENABLED.';
  if (!process.env.RAZORPAY_MODE?.trim()) return 'Razorpay Test checkout requires RAZORPAY_MODE=test.';
  try {
    if (getRazorpayMode() !== 'test') return 'Razorpay Test checkout requires RAZORPAY_MODE=test and is unavailable in Live Mode.';
  } catch (error) {
    return error instanceof Error ? error.message : 'Razorpay Test checkout requires a valid RAZORPAY_MODE.';
  }
  if (!process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET || process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length < 32) return 'Razorpay Test checkout requires a server-only signing secret of at least 32 characters.';
  if (!isRazorpayConfigValid()) return 'Razorpay Test checkout requires a valid rzp_test_ key pair.';
  return 'Razorpay Test checkout is ready for anonymous payment/signature verification only; no Supabase commerce record or entitlement is persisted.';
}
