import 'server-only';

export type RazorpayMode = 'test' | 'live';

export const RAZORPAY_TEST_MODE_LABEL = 'Razorpay Test Mode';
export const RAZORPAY_LIVE_MODE_LABEL = 'Razorpay Live Mode';
export const RAZORPAY_TEST_PRODUCT_SLUG = 'kaggle-free-tpu-setup-guide';
export const RAZORPAY_TEST_PRODUCT_PRICE_PAISE = 6000;

const RAZORPAY_MODE_VALUES = new Set<RazorpayMode>(['test', 'live']);

/**
 * Read the configured provider mode without making a provider request. The
 * default remains Test so local/Preview environments fail closed unless their
 * Test checkout is explicitly enabled.
 */
export function getRazorpayMode(): RazorpayMode {
  const configured = process.env.RAZORPAY_MODE?.trim().toLowerCase() || 'test';
  if (!RAZORPAY_MODE_VALUES.has(configured as RazorpayMode)) {
    throw new Error('RAZORPAY_MODE must be exactly "test" or "live".');
  }
  return configured as RazorpayMode;
}

export function getRazorpayConfigDiagnostics() {
  // Diagnostics are deliberately presence-only. Never include a key prefix,
  // secret length or any other credential-derived value in logs or responses.
  return {
    configuredMode: process.env.RAZORPAY_MODE?.trim().toLowerCase() || null,
    keyIdPresent: Boolean(process.env.RAZORPAY_KEY_ID?.trim()),
    keySecretPresent: Boolean(process.env.RAZORPAY_KEY_SECRET),
  };
}

function assertProductionLiveEnvironment() {
  if (process.env.VERCEL_ENV !== 'production') {
    throw new Error('Razorpay Live Mode is allowed only on a Vercel Production deployment.');
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!siteUrl) throw new Error('Razorpay Live Mode requires NEXT_PUBLIC_SITE_URL.');
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== 'https:') throw new Error();
  } catch {
    throw new Error('Razorpay Live Mode requires an HTTPS NEXT_PUBLIC_SITE_URL.');
  }
}

export function getRazorpayConfig() {
  const mode = getRazorpayMode();
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const expectedPrefix = mode === 'live' ? 'rzp_live_' : 'rzp_test_';

  if (!keyId || !keySecret) {
    throw new Error('Razorpay server environment variables are not configured.');
  }
  if (!keyId.startsWith(expectedPrefix)) {
    throw new Error(`RAZORPAY_MODE=${mode} requires a matching ${expectedPrefix} key.`);
  }
  if (mode === 'live') assertProductionLiveEnvironment();

  return { mode, keyId, keySecret };
}

export function razorpayModeLabel(mode: RazorpayMode) {
  return mode === 'live' ? RAZORPAY_LIVE_MODE_LABEL : RAZORPAY_TEST_MODE_LABEL;
}

export function isRazorpayConfigValid() {
  try {
    getRazorpayConfig();
    return true;
  } catch {
    return false;
  }
}
