import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

export type AssetUploadIntent = {
  version: 1;
  bucket: 'store-private';
  productId: string;
  deliveryItemId: string;
  path: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt: number;
  nonce: string;
};

function intentSecret(secret = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  if (!secret) throw new Error('Supabase server configuration is incomplete.');
  return secret;
}

function sign(encodedPayload: string, secret?: string) {
  return createHmac('sha256', intentSecret(secret)).update(encodedPayload).digest('base64url');
}

export function createAssetUploadIntent(payload: Omit<AssetUploadIntent, 'version' | 'nonce'> & { nonce: string }, secret?: string) {
  const fullPayload: AssetUploadIntent = { version: 1, ...payload };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  return `${encodedPayload}.${sign(encodedPayload, secret)}`;
}

export function verifyAssetUploadIntent(value: unknown, secret?: string): AssetUploadIntent | null {
  if (typeof value !== 'string') return null;
  const separator = value.lastIndexOf('.');
  if (separator <= 0 || separator === value.length - 1) return null;

  const encodedPayload = value.slice(0, separator);
  const suppliedSignature = value.slice(separator + 1);
  let expectedSignature: string;
  try {
    expectedSignature = sign(encodedPayload, secret);
  } catch {
    return null;
  }
  const supplied = Buffer.from(suppliedSignature, 'base64url');
  const expected = Buffer.from(expectedSignature, 'base64url');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<AssetUploadIntent>;
    if (
      payload.version !== 1 ||
      payload.bucket !== 'store-private' ||
      typeof payload.productId !== 'string' ||
      typeof payload.deliveryItemId !== 'string' ||
      typeof payload.path !== 'string' ||
      typeof payload.mimeType !== 'string' ||
      !Number.isInteger(payload.sizeBytes) ||
      !Number.isInteger(payload.expiresAt) ||
      typeof payload.nonce !== 'string'
    ) return null;
    return payload as AssetUploadIntent;
  } catch {
    return null;
  }
}
