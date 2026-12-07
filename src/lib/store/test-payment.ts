import 'server-only';

import { randomBytes } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatINR } from '@/lib/store/mock-data';
import { hmacSha256Hex, safeEqualHex } from '@/lib/store/security';
import { RAZORPAY_TEST_MODE_LABEL, RAZORPAY_TEST_PRODUCT_PRICE_PAISE, RAZORPAY_TEST_PRODUCT_SLUG, getRazorpayConfig } from '@/lib/store/razorpay';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

const RAZORPAY_API = 'https://api.razorpay.com/v1';
const TEST_RECEIPT_PREFIX = 'nexzen_test_';
const TEST_FLOW_VERSION = 'verification_only_v2_guest';
const DEFAULT_CURRENCY = 'INR';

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

type RazorpayProviderError = {
  code?: string;
  description?: string;
  field?: string;
  source?: string;
  step?: string;
  reason?: string;
};

class RazorpayRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'RazorpayRequestError';
  }
}

function signingSecret() {
  const secret = process.env.STORE_TEST_CHECKOUT_SIGNING_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('STORE_TEST_CHECKOUT_SIGNING_SECRET must contain at least 32 characters.');
  }
  return secret;
}

/** The public CTA and every API route use the same fail-closed Test gate. */
export function isTestPaymentEnabled() {
  return isTestPaymentConfigurationReady();
}

async function razorpayRequest<T>(path: string, init: RequestInit = {}) {
  const { keyId, keySecret } = getRazorpayConfig();
  let response: Response;
  try {
    response = await fetch(`${RAZORPAY_API}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
  } catch (error) {
    console.error('Razorpay Test API request failed before receiving a response:', {
      path,
      message: error instanceof Error ? error.message : String(error),
    });
    throw new Error('Razorpay Test API request failed before receiving a response.');
  }

  const body = await response.json().catch(() => null) as T | { error?: RazorpayProviderError } | null;
  if (!response.ok) {
    const providerError = body && typeof body === 'object' && 'error' in body && body.error && typeof body.error === 'object'
      ? body.error
      : undefined;
    const diagnostic: RazorpayProviderError = {
      code: typeof providerError?.code === 'string' ? providerError.code : undefined,
      description: typeof providerError?.description === 'string' ? providerError.description : undefined,
      field: typeof providerError?.field === 'string' ? providerError.field : undefined,
      source: typeof providerError?.source === 'string' ? providerError.source : undefined,
      step: typeof providerError?.step === 'string' ? providerError.step : undefined,
      reason: typeof providerError?.reason === 'string' ? providerError.reason : undefined,
    };
    console.error('Razorpay Test API request was rejected:', {
      path,
      status: response.status,
      ...diagnostic,
    });
    throw new RazorpayRequestError(
      diagnostic.description || `Razorpay request failed with ${response.status}.`,
      response.status,
      diagnostic.code,
    );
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

function providerOrderBinding(receipt: string) {
  return hmacSha256Hex(
    signingSecret(),
    `${TEST_FLOW_VERSION}|${receipt}|${RAZORPAY_TEST_PRODUCT_SLUG}|${RAZORPAY_TEST_PRODUCT_PRICE_PAISE}|${DEFAULT_CURRENCY}`,
  );
}

function providerOrderNotes(receipt: string) {
  return {
    checkout_mode: 'test',
    checkout_flow: TEST_FLOW_VERSION,
    product_slug: RAZORPAY_TEST_PRODUCT_SLUG,
    binding: providerOrderBinding(receipt),
  };
}

function assertTestOrder(order: RazorpayOrder) {
  const receipt = String(order.receipt ?? '');
  const notes = order.notes ?? {};
  if (
    !/^order_[A-Za-z0-9]+$/.test(order.id)
    || Number(order.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE
    || order.currency !== DEFAULT_CURRENCY
    || !receipt.startsWith(TEST_RECEIPT_PREFIX)
    || notes.checkout_mode !== 'test'
    || notes.checkout_flow !== TEST_FLOW_VERSION
    || notes.product_slug !== RAZORPAY_TEST_PRODUCT_SLUG
    || typeof notes.binding !== 'string'
  ) {
    throw new Error('This Razorpay order is not a valid server-created Test checkout order.');
  }
  if (!safeEqualHex(providerOrderBinding(receipt), notes.binding)) {
    throw new Error('This Razorpay order is not bound to the server-created Test checkout.');
  }
  return receipt;
}

export async function createTestPaymentOrder() {
  if (!isTestPaymentEnabled()) throw new Error('Razorpay Test checkout is not enabled.');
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
      notes: providerOrderNotes(receipt),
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

async function getServerCreatedProviderOrder(providerOrderId: string) {
  if (!/^order_[A-Za-z0-9]+$/.test(providerOrderId)) throw new Error('The Razorpay Test order ID is invalid.');
  const order = await razorpayRequest<RazorpayOrder>(`/orders/${encodeURIComponent(providerOrderId)}`);
  assertTestOrder(order);
  return order;
}

export async function verifyTestPayment(input: { providerOrderId: string; paymentId: string; signature: string }) {
  if (!isTestPaymentEnabled()) throw new Error('Razorpay Test checkout is not enabled.');
  if (!/^pay_[A-Za-z0-9]+$/.test(input.paymentId)) throw new Error('The Razorpay Test payment ID is invalid.');
  if (!/^order_[A-Za-z0-9]+$/.test(input.providerOrderId)) throw new Error('The Razorpay Test order ID is invalid.');
  if (!/^[0-9a-f]{64}$/i.test(input.signature)) throw new Error('The Razorpay Test payment signature is invalid.');
  const order = await getServerCreatedProviderOrder(input.providerOrderId);
  const { keySecret } = getRazorpayConfig();
  const expectedSignature = hmacSha256Hex(keySecret, `${order.id}|${input.paymentId}`);
  if (!safeEqualHex(expectedSignature, input.signature)) throw new Error('Invalid Razorpay Test payment signature.');

  const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(input.paymentId)}`);
  if (payment.id !== input.paymentId || payment.order_id !== order.id || payment.status !== 'captured') throw new Error('Razorpay has not confirmed a captured Test payment.');
  if (Number(payment.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || payment.currency !== DEFAULT_CURRENCY) throw new Error('Captured Test payment amount or currency does not match the approved product.');
  return { status: 'verified' as const, providerOrderId: order.id, paymentId: payment.id, productSlug: RAZORPAY_TEST_PRODUCT_SLUG, amountPaise: payment.amount, currency: payment.currency, persisted: false };
}

export async function inspectFailedTestPayment(input: { providerOrderId: string; paymentId: string }) {
  if (!isTestPaymentEnabled()) throw new Error('Razorpay Test checkout is not enabled.');
  if (!/^pay_[A-Za-z0-9]+$/.test(input.paymentId)) throw new Error('The Razorpay Test payment ID is invalid.');
  const order = await getServerCreatedProviderOrder(input.providerOrderId);
  const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(input.paymentId)}`);
  if (payment.id !== input.paymentId || payment.order_id !== order.id || payment.status !== 'failed') throw new Error('Razorpay has not confirmed a failed Test payment for this order.');
  if (Number(payment.amount) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || payment.currency !== DEFAULT_CURRENCY) throw new Error('Failed Test payment amount or currency does not match the approved product.');
  return { status: 'failed' as const, providerOrderId: order.id, paymentId: payment.id, persisted: false };
}

export async function inspectCancelledTestOrder(providerOrderId: string) {
  if (!isTestPaymentEnabled()) throw new Error('Razorpay Test checkout is not enabled.');
  const order = await getServerCreatedProviderOrder(providerOrderId);
  if (order.status === 'paid') throw new Error('Razorpay reports this Test order as paid; do not treat the checkout as cancelled.');
  return { status: 'cancelled' as const, providerOrderId: order.id, persisted: false };
}
