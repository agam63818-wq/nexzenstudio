import 'server-only';

import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  createOpaqueToken,
  guestClaimTtlSeconds,
  guestSessionTtlSeconds,
  hashOpaqueToken,
  isValidEmail,
  normalizeEmail,
  toIsoAfterSeconds,
} from '@/lib/store/security';

export const GUEST_SESSION_COOKIE = 'nexzen_guest_session';

async function sendClaimEmail(email: string, rawToken: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.STORE_EMAIL_FROM;
  if (!apiKey || !from) throw new Error('Guest claim email delivery is not configured.');

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!baseUrl) throw new Error('NEXT_PUBLIC_SITE_URL is required for guest claim email delivery.');
  let parsedBaseUrl: URL;
  try {
    parsedBaseUrl = new URL(baseUrl);
    if (!['http:', 'https:'].includes(parsedBaseUrl.protocol)) throw new Error();
    if (process.env.NODE_ENV === 'production' && parsedBaseUrl.protocol !== 'https:') throw new Error();
  } catch {
    throw new Error('NEXT_PUBLIC_SITE_URL must be a valid HTTP(S) URL; production guest-claim links require HTTPS.');
  }
  const claimUrl = `${parsedBaseUrl.toString().replace(/\/$/, '')}/api/store/guest/claim?token=${encodeURIComponent(rawToken)}`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Your NexZen Studio product library link',
      html: `<p>Your secure NexZen Studio library link is ready.</p><p><a href="${claimUrl}">Open your product library</a></p><p>This link expires in ${Math.round(guestClaimTtlSeconds() / 60)} minutes and can be used once.</p>`,
    }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Guest claim email could not be sent.');
}

export async function requestGuestClaim(emailInput: string, requestKey = emailInput) {
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) throw new Error('Enter a valid email address.');

  const admin = createAdminClient();
  const { data: rateAllowed, error: rateError } = await admin.rpc('store_consume_guest_claim_rate_limit', {
    p_key_hash: hashOpaqueToken(`claim:${normalizeEmail(requestKey)}`),
  });
  if (rateError) throw rateError;
  if (rateAllowed !== true) throw new Error('Please wait before requesting another library link.');

  // Look up only an existing guest customer. Do not create rows for arbitrary
  // email probes, and treat an already-linked account exactly like an unknown
  // address so the endpoint cannot enumerate account ownership.
  const { data: customer, error: customerError } = await admin
    .from('store_customers')
    .select('id,user_id,customer_type')
    .eq('email_normalized', email)
    .maybeSingle();
  if (customerError) throw customerError;
  if (!customer || customer.user_id || customer.customer_type !== 'guest') return;

  const { count, error: countError } = await admin
    .from('store_product_access')
    .select('id', { count: 'exact', head: true })
    .eq('customer_id', customer.id)
    .eq('status', 'active');
  if (countError) throw countError;

  // Do not reveal whether an email has purchased anything.
  if (!count) return;

  const rawToken = createOpaqueToken(32);
  const { data: token, error } = await admin
    .from('store_guest_claim_tokens')
    .insert({
      customer_id: customer.id,
      token_hash: hashOpaqueToken(rawToken),
      expires_at: toIsoAfterSeconds(guestClaimTtlSeconds()),
    })
    .select('id')
    .single();
  if (error) throw error;

  try {
    await sendClaimEmail(email, rawToken);
  } catch (error) {
    await admin.from('store_guest_claim_tokens').delete().eq('id', token.id);
    throw error;
  }
}

export async function consumeGuestClaim(rawToken: string) {
  if (!rawToken || rawToken.length < 30) throw new Error('Invalid or expired claim link.');
  const rawSession = createOpaqueToken(32);
  const admin = createAdminClient();
  const { error } = await admin.rpc('store_consume_guest_claim', {
    p_token_hash: hashOpaqueToken(rawToken),
    p_session_hash: hashOpaqueToken(rawSession),
    p_session_expires_at: toIsoAfterSeconds(guestSessionTtlSeconds()),
  });
  if (error) throw new Error('Invalid or expired claim link.');
  return rawSession;
}

/** Create the same server-backed guest session after a verified payment so the
 * buyer can open the success-page download immediately. The download route
 * still re-checks this session, active access and entitlement on every request.
 */
export async function createVerifiedGuestSession(customerId: string) {
  const admin = createAdminClient();
  const { data: customer, error: customerError } = await admin
    .from('store_customers')
    .select('id,user_id,customer_type')
    .eq('id', customerId)
    .maybeSingle();
  if (customerError) throw customerError;
  if (!customer || customer.user_id || customer.customer_type !== 'guest') return null;

  const rawSession = createOpaqueToken(32);
  const { error } = await admin.from('store_guest_claim_sessions').insert({
    customer_id: customer.id,
    session_hash: hashOpaqueToken(rawSession),
    expires_at: toIsoAfterSeconds(guestSessionTtlSeconds()),
  });
  if (error) throw error;
  return rawSession;
}

export async function getGuestCustomerFromSession() {
  const cookieStore = await cookies();
  const rawSession = cookieStore.get(GUEST_SESSION_COOKIE)?.value;
  if (!rawSession) return null;

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from('store_guest_claim_sessions')
    .select('id,customer_id,expires_at')
    .eq('session_hash', hashOpaqueToken(rawSession))
    .is('revoked_at', null)
    .gt('expires_at', now)
    .maybeSingle();
  if (error || !data) return null;

  const { data: customer, error: customerError } = await admin
    .from('store_customers')
    .select('user_id,customer_type')
    .eq('id', data.customer_id)
    .maybeSingle();
  if (customerError || !customer || customer.user_id || customer.customer_type !== 'guest') {
    await admin.from('store_guest_claim_sessions').update({ revoked_at: now }).eq('id', data.id);
    return null;
  }

  await admin
    .from('store_guest_claim_sessions')
    .update({ last_seen_at: now })
    .eq('id', data.id);

  return { id: data.customer_id, sessionId: data.id };
}

export async function revokeGuestSession() {
  const cookieStore = await cookies();
  const rawSession = cookieStore.get(GUEST_SESSION_COOKIE)?.value;
  if (!rawSession) return;
  const admin = createAdminClient();
  await admin
    .from('store_guest_claim_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('session_hash', hashOpaqueToken(rawSession));
}
