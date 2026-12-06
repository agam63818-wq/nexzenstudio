import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { hmacSha256Hex } from '@/lib/store/security';

const TEST_RATE_LIMITS = {
  create: { limit: 5, windowSeconds: 900 },
  verify: { limit: 30, windowSeconds: 900 },
  failed: { limit: 30, windowSeconds: 900 },
  cancelled: { limit: 30, windowSeconds: 900 },
} as const;

export type TestPaymentRateLimitAction = keyof typeof TEST_RATE_LIMITS;

function signingSecret() {
  const secret = process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET;
  if (!secret || secret.length < 32) throw new Error('Razorpay Test checkout rate limiter is not configured.');
  return secret;
}

function requestClientKey(request: Request) {
  const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim()
    || 'unknown-client';
  return forwardedFor.slice(0, 128);
}

/**
 * Uses the existing atomic service-role rate-limit function. Only a keyed,
 * HMAC-derived counter is stored; this does not create a Test order, payment,
 * customer, entitlement, download or other Production commerce record.
 */
export async function consumeTestPaymentRateLimit(request: Request, action: TestPaymentRateLimitAction) {
  const limits = TEST_RATE_LIMITS[action];
  const keyHash = hmacSha256Hex(signingSecret(), `razorpay-test:${action}:${requestClientKey(request)}`);
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('store_consume_guest_claim_rate_limit', {
    p_key_hash: keyHash,
    p_limit: limits.limit,
    p_window_seconds: limits.windowSeconds,
  });
  if (error) {
    // Keep the browser response generic, but retain the provider-safe database
    // error in server logs so an RPC/schema regression is diagnosable.
    console.error('Razorpay Test rate limiter RPC failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new Error('Razorpay Test checkout rate limiter is unavailable.');
  }
  return data === true;
}
