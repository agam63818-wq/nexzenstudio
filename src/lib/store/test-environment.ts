import 'server-only';

import { isRazorpayConfigValid } from '@/lib/store/razorpay';

/**
 * Razorpay Test Mode is a payment-verification flow for anonymous visitors.
 * It reads the existing Production catalog and intentionally performs no
 * Supabase commerce write. Customer Auth, registration, email confirmation and
 * buyer allowlists are not part of this guest checkout boundary.
 */
export function isTestPaymentConfigurationReady() {
  return process.env.STORE_TEST_CHECKOUT_ENABLED === 'true'
    && process.env.RAZORPAY_MODE?.trim().toLowerCase() === 'test'
    && Boolean(process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET && process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length >= 32)
    && isRazorpayConfigValid();
}

export function getTestEnvironmentDiagnostic() {
  if (process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true') return 'Razorpay Test checkout is disabled by STORE_TEST_CHECKOUT_ENABLED.';
  if (process.env.RAZORPAY_MODE?.trim().toLowerCase() !== 'test') return 'Razorpay Test checkout requires RAZORPAY_MODE=test.';
  if (!process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET || process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length < 32) return 'Razorpay Test checkout requires a server-only signing secret of at least 32 characters.';
  if (!isRazorpayConfigValid()) return 'Razorpay Test checkout requires a valid rzp_test_ key pair.';
  return 'Razorpay Test checkout is ready for anonymous payment/signature verification only; no Supabase commerce record or entitlement is persisted.';
}
