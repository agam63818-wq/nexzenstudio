import 'server-only';

import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { requireAuthorizedTestBuyer } from '@/lib/store/test-access';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';
import { sha256Hex } from '@/lib/store/security';
import { PRIVATE_BUCKET } from '@/lib/store/asset-policy';

export function testStoreDisabledResponse() {
  return NextResponse.json(
    { error: 'Razorpay Test Mode is not enabled or its isolated Test Supabase environment is incomplete.' },
    { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '3600' } },
  );
}

export function testStoreAuthErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : 'Test Mode authorization failed.';
  const status = /sign in|authorized|confirm|identity email/i.test(message) ? 403 : 503;
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function requireTestBuyerOrResponse() {
  if (!isTestCheckoutConfigured()) return { response: testStoreDisabledResponse() } as const;
  try {
    return { buyer: await requireAuthorizedTestBuyer() } as const;
  } catch (error) {
    return { response: testStoreAuthErrorResponse(error) } as const;
  }
}

export function testDeliveryVisitorHash(customerId: string, itemId: string) {
  return createHash('sha256').update(`test-delivery:${customerId}:${itemId}`).digest('hex');
}

export function assertTestPrivateDeliveryPath(path: string, productId: string) {
  if (!path.startsWith(`products/${productId}/private/`) || path.includes('..') || path.startsWith('/')) {
    throw new Error('Private Test delivery path is misconfigured.');
  }
  return PRIVATE_BUCKET;
}

export function testEventHash(rawBody: string) {
  return sha256Hex(rawBody);
}
