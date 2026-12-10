import 'server-only';

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function createOpaqueToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

const GUEST_CLAIM_PEPPER_MIN_LENGTH = 32;

export function getGuestClaimPepperDiagnostics() {
  const pepper = process.env.STORE_GUEST_CLAIM_PEPPER;
  return {
    configured: Boolean(pepper),
    meetsMinimumLength: typeof pepper === 'string' && pepper.length >= GUEST_CLAIM_PEPPER_MIN_LENGTH,
  };
}

function getPepper() {
  const pepper = process.env.STORE_GUEST_CLAIM_PEPPER;
  if (!pepper || pepper.length < GUEST_CLAIM_PEPPER_MIN_LENGTH) {
    throw new Error('STORE_GUEST_CLAIM_PEPPER must be configured with at least 32 characters.');
  }
  return pepper;
}

export function hashOpaqueToken(token: string) {
  return createHmac('sha256', getPepper()).update(token).digest('hex');
}

export function sha256Hex(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacSha256Hex(secret: string, value: string) {
  return createHmac('sha256', secret).update(value).digest('hex');
}

export function safeEqualHex(left: string, right: string) {
  if (!/^[0-9a-f]+$/i.test(left) || !/^[0-9a-f]+$/i.test(right) || left.length !== right.length || left.length % 2 !== 0) {
    return false;
  }
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function guestClaimTtlSeconds() {
  const value = Number(process.env.STORE_GUEST_CLAIM_TTL_SECONDS ?? 900);
  return Number.isFinite(value) && value >= 60 && value <= 3600 ? value : 900;
}

export function guestSessionTtlSeconds() {
  const value = Number(process.env.STORE_GUEST_SESSION_TTL_SECONDS ?? 86400);
  return Number.isFinite(value) && value >= 300 && value <= 604800 ? value : 86400;
}

export function toIsoAfterSeconds(seconds: number) {
  return new Date(Date.now() + seconds * 1000).toISOString();
}
