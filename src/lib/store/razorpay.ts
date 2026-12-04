import 'server-only';

export type RazorpayMode = 'test' | 'live';

const RAZORPAY_MODE_VALUES = new Set<RazorpayMode>(['test', 'live']);

/**
 * The default is intentionally non-live. A deployment must opt into live mode
 * and provide a matching rzp_live_ key explicitly.
 */
export function getRazorpayMode(): RazorpayMode {
  const configured = process.env.RAZORPAY_MODE?.trim().toLowerCase() || 'test';
  if (!RAZORPAY_MODE_VALUES.has(configured as RazorpayMode)) {
    throw new Error('RAZORPAY_MODE must be either test or live.');
  }
  return configured as RazorpayMode;
}

export function getRazorpayConfig() {
  const mode = getRazorpayMode();
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const expectedPrefix = mode === 'test' ? 'rzp_test_' : 'rzp_live_';

  if (mode === 'live' && process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    throw new Error('Live Razorpay mode is not allowed on a non-production Vercel deployment.');
  }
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
