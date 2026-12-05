import 'server-only';

import { randomBytes } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatINR } from '@/lib/store/mock-data';
import { hmacSha256Hex, normalizeEmail, isValidEmail, safeEqualHex, sha256Hex } from '@/lib/store/security';
import { RAZORPAY_TEST_MODE_LABEL, RAZORPAY_TEST_PRODUCT_PRICE_PAISE, RAZORPAY_TEST_PRODUCT_SLUG, getRazorpayConfig, isRazorpayConfigValid } from '@/lib/store/razorpay';
import { isTestBuyerEmailAllowed } from '@/lib/store/test-environment';

const RAZORPAY_API = 'https://api.razorpay.com/v1';
const TEST_RECEIPT_PREFIX = 'nexzen_test_';
const TEST_FLOW_VERSION = 'verification_only_v1';
const DEFAULT_CURRENCY = 'INR';

type TestAuthUser = {
  id: string;
  email: string;
};

type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt?: string | null;
  status?: string;
  notes?: Record<string, string | number | null>;
};

type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
};

function signingSecret() {
  const secret = process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('STORE_TEST_CHECKOUT_SIGNING_SECRET must contain at least 32 characters.');
  }
  return secret;
}

export function isTestPaymentEnabled() {
  return process.env.STORE_TEST_CHECKOUT_ENABLED === 'true'
    && process.env.RAZORPAY_MODE?.trim().toLowerCase() === 'test'
    && Boolean(process.env.STORE_TEST_BUYER_EMAILS?.trim())
    && Boolean(process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET && process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET.length >= 32)
    && isRazorpayConfigValid();
}

export async function getAuthorizedTestUser(): Promise<TestAuthUser> {
  if (!isTestPaymentEnabled()) throw new Error('Razorpay Test checkout is not enabled.');

  const authClient = await createClient();
  const { data, error } = await authClient.auth.getUser();
  if (error) throw error;
  const user = data.user;
  if (!user) throw new Error('Sign in with the authorized account before using Razorpay Test Mode.');
  if (!user.email_confirmed_at) throw new Error('Confirm your account email before using Razorpay Test Mode.');

  const email = normalizeEmail(user.email ?? '');
  if (!isValidEmail(email) || !isTestBuyerEmailAllowed(email)) {
    throw new Error('This account is not authorized for Razorpay Test Mode.');
  }
  return { id: user.id, email };
}

export async function isAuthorizedTestBuyer() {
  try {
    await getAuthorizedTestUser();
    return true;
  } catch {
    return false;
  }
}

async function razorpayRequest<T>(path: string, init: RequestInit = {}) {
  const { keySecret } = getRazorpayConfig();
  const response = await fetch(`${RAZORPAY_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
  const body = await response.json().catch(() => null) as T | { error?: { description?: string } } | null;
  if (!response.ok) {
    const description = body && typeof body === 'object' && 'error' in body ? body.error?.description : undefined;
    throw new Error(description || `Razorpay request failed with ${response.status}.`);
  }
  return body as T;
}

async function getApprovedProduct() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_products')
    .select('id,slug,title,price_paise,currency,status')
    .eq('slug', RAZORPAY_TEST_PRODUCT_SLUG)
    .eq('status', 'published')
    .eq('currency', DEFAULT_CURRENCY)
    .maybeSingle();
  if (error) throw error;
  if (!data || Number(data.price_paise) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE) {
    throw new Error('The approved ₹60 Test product is unavailable or its server price changed.');
  }
  return data;
}

function providerOrderNotes(user: TestAuthUser, receipt: string) {
  return {
    checkout_mode: 'test',
    checkout_flow: TEST_FLOW_VERSION,
    product_slug: RAZORPAY_TEST_PRODUCT_SLUG,
    buyer_hash: sha256Hex(`razorpay-test-buyer:${user.id}:${user.email}`),
    binding: hmacSha256Hex(signingSecret(), `${user.id}|${user.email}|${receipt}|${RAZORPAY_TEST_PRODUCT_SLUG}|${RAZORPAY_TEST_PRODUCT_PRICE_PAISE}`),
  };
}

function assertOwnedTestOrder(order: RazorpayOrder, user: TestAuthUser) {
  const receipt = String(order.receipt ?? '');
  const notes = order.notes ?? {};
  if (
    order.id.length < 8
    || Number(order.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE
    || order.currency !== DEFAULT_CURRENCY
    || !receipt.startsWith(TEST_RECEIPT_PREFIX)
    || notes.checkout_mode !== 'test'
    || notes.checkout_flow !== TEST_FLOW_VERSION
    || notes.product_slug !== RAZORPAY_TEST_PRODUCT_SLUG
    || notes.buyer_hash !== sha256Hex(`razorpay-test-buyer:${user.id}:${user.email}`)
  ) {
    throw new Error('This Razorpay order is not a valid authorized Test checkout order.');
  }
  const expectedBinding = hmacSha256Hex(signingSecret(), `${user.id}|${user.email}|${receipt}|${RAZORPAY_TEST_PRODUCT_SLUG}|${RAZORPAY_TEST_PRODUCT_PRICE_PAISE}`);
  if (!safeEqualHex(expectedBinding, String(notes.binding ?? ''))) throw new Error('This Razorpay order is not bound to the authorized Test account.');
  return receipt;
}

export async function createTestPaymentOrder() {
  const user = await getAuthorizedTestUser();
  const product = await getApprovedProduct();
  const { keyId, mode } = getRazorpayConfig();
  // Razorpay receipts are capped at 40 characters; this value is 38 chars.
  const receipt = `${TEST_RECEIPT_PREFIX}${Date.now()}_${randomBytes(6).toString('hex')}`;
  const order = await razorpayRequest<RazorpayOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: RAZORPAY_TEST_PRODUCT_PRICE_PAISE,
      currency: DEFAULT_CURRENCY,
      receipt,
      notes: providerOrderNotes(user, receipt),
    }),
  });
  if (!/^order_[A-Za-z0-9]+$/.test(order.id) || Number(order.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || order.currency !== DEFAULT_CURRENCY) {
    throw new Error('Razorpay returned an unexpected Test order.');
  }
  return {
    providerOrderId: order.id,
    amountPaise: RAZORPAY_TEST_PRODUCT_PRICE_PAISE,
    currency: DEFAULT_CURRENCY,
    keyId,
    mode,
    modeLabel: RAZORPAY_TEST_MODE_LABEL,
    displayAmount: formatINR(RAZORPAY_TEST_PRODUCT_PRICE_PAISE),
    productSlug: product.slug,
    persisted: false,
  };
}

async function getOwnedProviderOrder(providerOrderId: string, user: TestAuthUser) {
  if (!/^order_[A-Za-z0-9]+$/.test(providerOrderId)) throw new Error('The Razorpay Test order ID is invalid.');
  const order = await razorpayRequest<RazorpayOrder>(`/orders/${encodeURIComponent(providerOrderId)}`);
  assertOwnedTestOrder(order, user);
  return order;
}

export async function verifyTestPayment(input: { providerOrderId: string; paymentId: string; signature: string }) {
  if (!/^pay_[A-Za-z0-9]+$/.test(input.paymentId)) throw new Error('The Razorpay Test payment ID is invalid.');
  if (!/^[0-9a-f]{64}$/i.test(input.signature)) throw new Error('The Razorpay Test payment signature is invalid.');
  const user = await getAuthorizedTestUser();
  const order = await getOwnedProviderOrder(input.providerOrderId, user);
  const { keySecret } = getRazorpayConfig();
  const expectedSignature = hmacSha256Hex(keySecret, `${order.id}|${input.paymentId}`);
  if (!safeEqualHex(expectedSignature, input.signature)) throw new Error('Invalid Razorpay Test payment signature.');

  const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(input.paymentId)}`);
  if (payment.id !== input.paymentId || payment.order_id !== order.id || payment.status !== 'captured') throw new Error('Razorpay has not confirmed a captured Test payment.');
  if (Number(payment.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || payment.currency !== DEFAULT_CURRENCY) throw new Error('Captured Test payment amount or currency does not match the approved product.');
  return { status: 'verified' as const, providerOrderId: order.id, paymentId: payment.id, productSlug: RAZORPAY_TEST_PRODUCT_SLUG, amountPaise: payment.amount, currency: payment.currency, persisted: false };
}

export async function inspectFailedTestPayment(input: { providerOrderId: string; paymentId: string }) {
  if (!/^pay_[A-Za-z0-9]+$/.test(input.paymentId)) throw new Error('The Razorpay Test payment ID is invalid.');
  const user = await getAuthorizedTestUser();
  const order = await getOwnedProviderOrder(input.providerOrderId, user);
  const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(input.paymentId)}`);
  if (payment.id !== input.paymentId || payment.order_id !== order.id || payment.status !== 'failed') throw new Error('Razorpay has not confirmed a failed Test payment for this order.');
  if (Number(payment.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || payment.currency !== DEFAULT_CURRENCY) throw new Error('Failed Test payment amount or currency does not match the approved product.');
  return { status: 'failed' as const, providerOrderId: order.id, paymentId: payment.id, persisted: false };
}

export async function inspectCancelledTestOrder(providerOrderId: string) {
  const user = await getAuthorizedTestUser();
  const order = await getOwnedProviderOrder(providerOrderId, user);
  if (order.status === 'paid') throw new Error('Razorpay reports this Test order as paid; do not treat the checkout as cancelled.');
  return { status: 'cancelled' as const, providerOrderId: order.id, persisted: false };
}
