import 'server-only';

export type RazorpayMode = 'test';

export const RAZORPAY_TEST_MODE_LABEL = 'Razorpay Test Mode';
export const RAZORPAY_TEST_PRODUCT_SLUG = 'kaggle-free-tpu-setup-guide';
export const RAZORPAY_TEST_PRODUCT_PRICE_PAISE = 6000;

const RAZORPAY_MODE_VALUES = new Set<RazorpayMode>(['test']);

/**
 * Razorpay is intentionally Test Mode only for this release. Reject every
 * other value before checkout, refunds, or webhook processing can reach the
 * provider or mutate commerce state.
 */
export function getRazorpayMode(): RazorpayMode {
  const configured = process.env.RAZORPAY_MODE?.trim().toLowerCase() || 'test';
  if (!RAZORPAY_MODE_VALUES.has(configured as RazorpayMode)) {
    throw new Error('RAZORPAY_MODE must be test in this release.');
  }
  return 'test';
}

export function getRazorpayConfigDiagnostics() {
  const configuredMode = process.env.RAZORPAY_MODE?.trim().toLowerCase() || null;
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return {
    configuredMode,
    keyIdPresent: Boolean(keyId),
    keyIdPrefix: keyId ? keyId.slice(0, 8) : null,
    keySecretPresent: Boolean(keySecret),
    keySecretLength: keySecret.length,
  };
}

export function getRazorpayConfig() {
  const mode = getRazorpayMode();
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const expectedPrefix = 'rzp_test_';

  if (!keyId || !keySecret) {
    throw new Error('Razorpay server environment variables are not configured.');
  }
  if (!keyId.startsWith(expectedPrefix)) {
    throw new Error(`RAZORPAY_MODE=${mode} requires a matching ${expectedPrefix} key.`);
  }

  return { mode, keyId, keySecret };
}

export function isRazorpayConfigValid() {
  try {
    getRazorpayConfig();
    return true;
  } catch {
    return false;
  }
}
