import 'server-only';

import { isRazorpayConfigValid } from '@/lib/store/razorpay';

/**
 * Razorpay Test Mode is a provider verification flow only. It authenticates
 * through the existing Production Auth session, reads the Production catalog
 * price, and intentionally performs no Supabase commerce write.
 */
function configuredTestBuyerEmails() {
  return (process.env.STORE_TEST_BUYER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isTestBuyerEmailAllowed(email: string) {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && configuredTestBuyerEmails().includes(normalized);
}

export function isTestPaymentConfigurationReady() {
  return process.env.STORE_TEST_CHECKOUT_ENABLED === 'true'
    && process.env.RAZORPAY_MODE?.trim().toLowerCase() === 'test'
    && configuredTestBuyerEmails().length > 0
    && Boolean(process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET && process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length >= 32)
    && isRazorpayConfigValid();
}

export function getTestEnvironmentDiagnostic() {
  if (process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true') return 'Razorpay Test checkout is disabled by STORE_TEST_CHECKOUT_ENABLED.';
  if (process.env.RAZORPAY_MODE?.trim().toLowerCase() !== 'test') return 'Razorpay Test checkout requires RAZORPAY_MODE=test.';
  if (!configuredTestBuyerEmails().length) return 'Razorpay Test checkout requires an authorized buyer email allowlist.';
  if (!process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET || process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length < 32) return 'Razorpay Test checkout requires a server-only signing secret of at least 32 characters.';
  if (!isRazorpayConfigValid()) return 'Razorpay Test checkout requires a valid rzp_test_ key pair.';
  return 'Razorpay Test checkout is ready for payment/signature verification only; no Supabase commerce record or entitlement is persisted.';
}
