import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatINR } from '@/lib/store/mock-data';
import { normalizeEmail, isValidEmail, sha256Hex } from '@/lib/store/security';

const DEFAULT_CURRENCY = 'INR';
const RAZORPAY_API = 'https://api.razorpay.com/v1';

export type StoreProductRecord = {
  id: string;
  slug: string;
  title: string;
  eyebrow: string | null;
  short_description: string | null;
  description: string | null;
  category: string | null;
  price_paise: number;
  compare_at_paise: number | null;
  currency: string;
  product_kind: 'single' | 'bundle';
  format_label: string | null;
  delivery_label: string | null;
  accent: 'violet' | 'cyan' | 'pink' | 'gold';
  badge: string | null;
  featured: boolean;
  tags: string[];
  cover_path: string | null;
  status: 'draft' | 'published' | 'archived';
};

type CheckoutInput = {
  items: Array<{ slug: string; quantity?: number }>;
  email?: string;
};

type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
};

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('Razorpay server environment variables are not configured.');
  }
  return { keyId, keySecret };
}

function basicAuth(keyId: string, keySecret: string) {
  return Buffer.from(`${keyId}:${keySecret}`).toString('base64');
}

async function razorpayRequest<T>(path: string, init: RequestInit = {}) {
  const { keyId, keySecret } = getRazorpayConfig();
  const response = await fetch(`${RAZORPAY_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${basicAuth(keyId, keySecret)}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });

  const body = (await response.json().catch(() => null)) as T | { error?: { description?: string } } | null;
  if (!response.ok) {
    const errorBody = body && typeof body === 'object' && 'error' in body ? body as { error?: { description?: string } } : null;
    const message = errorBody?.error?.description;
    throw new Error(message || `Razorpay request failed with ${response.status}.`);
  }
  return body as T;
}

async function currentUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

const STORE_PRODUCT_COLUMNS = 'id,slug,title,eyebrow,short_description,description,category,price_paise,compare_at_paise,currency,product_kind,format_label,delivery_label,accent,badge,featured,tags,cover_path,status';

export async function getPublishedStoreProducts() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_products')
    .select(STORE_PRODUCT_COLUMNS)
    .eq('status', 'published')
    .order('featured', { ascending: false })
    .order('published_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as StoreProductRecord[];
}

export async function getPublishedStoreProduct(slug: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_products')
    .select(STORE_PRODUCT_COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;
  return data as StoreProductRecord | null;
}

export async function getPublicDeliveryPreviews(productId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_product_delivery_items')
    .select('id,title,description,item_type,external_url,text_content,mime_type')
    .eq('product_id', productId)
    .eq('access_mode', 'public_preview')
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export function getPublicAssetUrl(path: string | null) {
  if (!path) return null;
  const admin = createAdminClient();
  return admin.storage.from('store-public').getPublicUrl(path).data.publicUrl;
}

export function storeProductToMockProduct(product: StoreProductRecord, previewTitles?: string[], coverUrl?: string | null) {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    eyebrow: product.eyebrow ?? (product.product_kind === 'bundle' ? 'Curated bundle' : 'Digital product'),
    shortDescription: product.short_description ?? '',
    description: product.description ?? product.short_description ?? '',
    category: product.category ?? 'Digital products',
    format: product.format_label ?? 'Digital download',
    deliveryLabel: product.delivery_label ?? 'Private delivery',
    pricePaise: Number(product.price_paise),
    compareAtPaise: product.compare_at_paise ? Number(product.compare_at_paise) : undefined,
    accent: product.accent,
    badge: product.badge ?? undefined,
    featured: product.featured,
    includes: ['Secure purchase receipt', 'Private product library access'],
    deliveryItems: previewTitles?.length ? previewTitles : [product.delivery_label ?? 'Private digital delivery'],
    tags: product.tags ?? [],
    coverUrl: coverUrl ?? undefined,
  };
}

export async function ensureCustomer(email: string, userId?: string) {
  const admin = createAdminClient();
  const normalized = normalizeEmail(email);
  const { data: existing, error: existingError } = await admin
    .from('store_customers')
    .select('id,user_id,email_normalized,customer_type')
    .eq('email_normalized', normalized)
    .maybeSingle();
  if (existingError) throw existingError;

  if (existing) {
    if (!userId && existing.user_id) {
      throw new Error('Sign in to purchase with an email already linked to an account.');
    }
    if (userId && existing.user_id && existing.user_id !== userId) {
      throw new Error('This customer email is already linked to another account.');
    }
    if (userId && (!existing.user_id || existing.customer_type !== 'account')) {
      let updateQuery = admin
        .from('store_customers')
        .update({ user_id: userId, customer_type: 'account', email_verified_at: new Date().toISOString() })
        .eq('id', existing.id);
      if (!existing.user_id) updateQuery = updateQuery.is('user_id', null);
      const { data, error } = await updateQuery.select('id,email_normalized').single();
      if (error) throw error;
      return data;
    }
    return existing;
  }

  const { data, error } = await admin
    .from('store_customers')
    .insert({
      email_normalized: normalized,
      user_id: userId ?? null,
      customer_type: userId ? 'account' : 'guest',
      email_verified_at: userId ? new Date().toISOString() : null,
    })
    .select('id,email_normalized')
    .single();
  if (error) throw error;
  return data;
}

export async function createCheckoutOrder(input: CheckoutInput) {
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) {
    throw new Error('Choose at least one product.');
  }

  const user = await currentUser();
  if (user && !user.email_confirmed_at) throw new Error('Confirm your account email before purchasing as an authenticated buyer.');
  const email = normalizeEmail(user?.email ?? input.email ?? '');
  if (!isValidEmail(email)) throw new Error('A valid email address is required.');

  const requested = new Map<string, number>();
  for (const item of input.items) {
    const slug = String(item.slug ?? '').trim();
    const quantity = Number(item.quantity ?? 1);
    if (!slug || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error('Invalid product selection.');
    }
    requested.set(slug, (requested.get(slug) ?? 0) + quantity);
  }

  const admin = createAdminClient();
  const { data: products, error: productError } = await admin
    .from('store_products')
    .select('id,slug,title,product_kind,price_paise,currency,status')
    .in('slug', [...requested.keys()])
    .eq('status', 'published');
  if (productError) throw productError;
  if (!products || products.length !== requested.size) throw new Error('One or more products are unavailable.');
  if (products.some((product) => product.currency !== DEFAULT_CURRENCY || Number(product.price_paise) <= 0)) {
    throw new Error('One or more products are not purchasable in the configured currency.');
  }

  const customer = await ensureCustomer(email, user?.id);
  const items = products.map((product) => {
    const quantity = requested.get(product.slug) ?? 1;
    return {
      product_id: product.id,
      title_snapshot: product.title,
      product_kind_snapshot: product.product_kind ?? 'single',
      unit_price_paise: Number(product.price_paise),
      quantity,
      line_total_paise: Number(product.price_paise) * quantity,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.line_total_paise, 0);
  const { data: order, error: orderError } = await admin
    .from('store_orders')
    .insert({
      customer_id: customer.id,
      currency: DEFAULT_CURRENCY,
      subtotal_paise: subtotal,
      discount_paise: 0,
      total_paise: subtotal,
      email_snapshot: email,
      status: 'pending',
    })
    .select('id,total_paise,currency')
    .single();
  if (orderError) throw orderError;

  const { error: itemError } = await admin.from('store_order_items').insert(
    items.map((item) => ({ ...item, order_id: order.id }))
  );
  if (itemError) {
    await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
    throw itemError;
  }

  try {
    const razorpayOrder = await razorpayRequest<{ id: string }>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(order.total_paise),
        currency: order.currency,
        receipt: order.id,
        notes: { nexzen_order_id: order.id },
      }),
    });

    const { error: updateError } = await admin
      .from('store_orders')
      .update({ provider_order_id: razorpayOrder.id })
      .eq('id', order.id);
    if (updateError) throw updateError;

    const { keyId } = getRazorpayConfig();
    return {
      localOrderId: order.id,
      providerOrderId: razorpayOrder.id,
      amountPaise: Number(order.total_paise),
      currency: order.currency,
      keyId,
      displayAmount: formatINR(Number(order.total_paise)),
    };
  } catch (error) {
    await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
    throw error;
  }
}

export async function fetchRazorpayPayment(paymentId: string) {
  return razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

async function ensureProductAccess(customerId: string, productId: string, sourceReference: string) {
  const admin = createAdminClient();
  const { data: active, error: activeError } = await admin
    .from('store_product_access')
    .select('id,status')
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'active')
    .maybeSingle();
  if (activeError) throw activeError;
  if (active) {
    await admin.from('store_product_access_events').upsert(
      {
        event_key: `access-grant:${active.id}:${sourceReference}`,
        access_id: active.id,
        action: 'grant',
        source: 'order',
        source_reference: sourceReference,
        reason: 'Verified captured payment',
      },
      { onConflict: 'event_key', ignoreDuplicates: true }
    );
    return active;
  }

  const { data: revoked } = await admin
    .from('store_product_access')
    .select('id,status')
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'revoked')
    .maybeSingle();

  if (revoked) {
    const { data, error } = await admin
      .from('store_product_access')
      .update({ status: 'active', revoked_at: null, revoked_by: null, revocation_reason: null })
      .eq('id', revoked.id)
      .select('id,status')
      .single();
    if (error) throw error;
    await admin.from('store_product_access_events').upsert(
      {
        event_key: `access-grant:${data.id}:${sourceReference}`,
        access_id: data.id,
        action: 'grant',
        source: 'order',
        source_reference: sourceReference,
        reason: 'Verified captured payment reactivated access',
      },
      { onConflict: 'event_key', ignoreDuplicates: true }
    );
    return data;
  }

  const { data, error } = await admin
    .from('store_product_access')
    .insert({ customer_id: customerId, product_id: productId, status: 'active' })
    .select('id,status')
    .single();
  if (error && error.code !== '23505') throw error;
  if (error) {
    const { data: raced, error: raceError } = await admin
      .from('store_product_access')
      .select('id,status')
      .eq('customer_id', customerId)
      .eq('product_id', productId)
      .eq('status', 'active')
      .single();
    if (raceError) throw raceError;
    return raced;
  }

  await admin.from('store_product_access_events').upsert(
    {
      event_key: `access-grant:${data.id}:${sourceReference}`,
      access_id: data.id,
      action: 'grant',
      source: 'order',
      source_reference: sourceReference,
      reason: 'Verified captured payment',
    },
    { onConflict: 'event_key', ignoreDuplicates: true }
  );
  return data;
}

async function targetProductsForOrderItem(item: { product_id: string; product_kind_snapshot: string }) {
  const admin = createAdminClient();
  if (item.product_kind_snapshot !== 'bundle') return [{ id: item.product_id, sourceType: 'purchase' as const }];

  const { data: components, error } = await admin
    .from('store_product_components')
    .select('component_product_id')
    .eq('bundle_product_id', item.product_id)
    .order('sort_order');
  if (error) throw error;
  return (components ?? []).map((component) => ({ id: component.component_product_id, sourceType: 'bundle' as const }));
}

export async function markFailedPayment(input: {
  providerOrderId: string;
  providerPaymentId: string;
  providerEventId?: string;
  rawBodySha256?: string;
  amountPaise: number;
  currency: string;
}) {
  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from('store_orders')
    .select('id,total_paise,currency')
    .eq('provider_order_id', input.providerOrderId)
    .single();
  if (orderError) throw orderError;
  if (Number(order.total_paise) !== input.amountPaise || order.currency !== input.currency) throw new Error('Failed payment does not match the local order.');

  if (input.providerEventId) {
    const { error: eventError } = await admin.from('store_payment_events').insert({
      provider_event_id: input.providerEventId,
      event_type: 'payment.failed',
      provider_order_id: input.providerOrderId,
      provider_payment_id: input.providerPaymentId,
      body_sha256: input.rawBodySha256 ?? sha256Hex(`${input.providerEventId}:${input.providerPaymentId}`),
    });
    if (eventError?.code === '23505') {
      const { data: existingEvent, error: existingEventError } = await admin
        .from('store_payment_events')
        .select('processed_at')
        .eq('provider_event_id', input.providerEventId)
        .maybeSingle();
      if (existingEventError) throw existingEventError;
      if (existingEvent?.processed_at) return { duplicate: true, orderId: order.id };
    } else if (eventError) {
      throw eventError;
    }
  }

  const { error: paymentError } = await admin.from('store_payments').upsert({
    order_id: order.id,
    provider_order_id: input.providerOrderId,
    provider_payment_id: input.providerPaymentId,
    provider_event_id: input.providerEventId ?? null,
    amount_paise: input.amountPaise,
    currency: input.currency,
    status: 'failed',
    signature_verified: true,
  }, { onConflict: 'provider_payment_id' });
  if (paymentError) throw paymentError;
  const { error: orderUpdateError } = await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
  if (orderUpdateError) throw orderUpdateError;
  if (input.providerEventId) {
    const { error: eventUpdateError } = await admin.from('store_payment_events').update({ processed_at: new Date().toISOString() }).eq('provider_event_id', input.providerEventId);
    if (eventUpdateError) throw eventUpdateError;
  }
  return { duplicate: false, orderId: order.id };
}

export async function settleCapturedPayment(input: {
  providerOrderId: string;
  providerPaymentId: string;
  providerEventId?: string;
  rawBodySha256?: string;
  amountPaise: number;
  currency: string;
  signatureVerified: boolean;
}) {
  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin
    .from('store_orders')
    .select('id,customer_id,total_paise,currency,status,provider_order_id')
    .eq('provider_order_id', input.providerOrderId)
    .single();
  if (orderError) throw orderError;
  if (order.status === 'refunded' || order.status === 'cancelled') throw new Error('A refunded or cancelled order cannot grant access again.');

  if (Number(order.total_paise) !== input.amountPaise || order.currency !== input.currency) {
    throw new Error('Payment amount or currency does not match the local order.');
  }

  if (input.providerEventId) {
    const { error: eventError } = await admin.from('store_payment_events').insert({
      provider_event_id: input.providerEventId,
      event_type: 'payment.captured',
      provider_order_id: input.providerOrderId,
      provider_payment_id: input.providerPaymentId,
      body_sha256: input.rawBodySha256 ?? sha256Hex(`${input.providerEventId}:${input.providerPaymentId}`),
    });
    if (eventError?.code === '23505') {
      const { data: existingEvent, error: existingEventError } = await admin
        .from('store_payment_events')
        .select('processed_at')
        .eq('provider_event_id', input.providerEventId)
        .maybeSingle();
      if (existingEventError) throw existingEventError;
      if (existingEvent?.processed_at) return { duplicate: true, orderId: order.id };
    } else if (eventError) {
      throw eventError;
    }
  }

  const { data: payment, error: paymentError } = await admin
    .from('store_payments')
    .upsert(
      {
        order_id: order.id,
        provider_order_id: input.providerOrderId,
        provider_payment_id: input.providerPaymentId,
        provider_event_id: input.providerEventId ?? null,
        amount_paise: input.amountPaise,
        currency: input.currency,
        status: 'verified',
        signature_verified: input.signatureVerified,
        captured_at: new Date().toISOString(),
      },
      { onConflict: 'provider_payment_id' }
    )
    .select('id')
    .single();
  if (paymentError) throw paymentError;

  const { data: items, error: itemsError } = await admin
    .from('store_order_items')
    .select('id,product_id,product_kind_snapshot')
    .eq('order_id', order.id);
  if (itemsError) throw itemsError;

  for (const item of items ?? []) {
    const targets = await targetProductsForOrderItem(item);
    for (const target of targets) {
      const access = await ensureProductAccess(order.customer_id, target.id, input.providerPaymentId);
      const grantKey = `${item.id}:${target.id}`;
      const { error: entitlementError } = await admin.from('store_entitlements').upsert(
        {
          order_item_id: item.id,
          payment_id: payment.id,
          customer_id: order.customer_id,
          product_id: target.id,
          access_id: access.id,
          source_type: target.sourceType,
          source_reference: input.providerPaymentId,
          grant_key: grantKey,
          status: 'active',
        },
        { onConflict: 'grant_key', ignoreDuplicates: true }
      );
      if (entitlementError) throw entitlementError;
    }
  }

  const { error: orderUpdateError } = await admin
    .from('store_orders')
    .update({ status: 'paid', paid_at: new Date().toISOString() })
    .eq('id', order.id);
  if (orderUpdateError) throw orderUpdateError;

  if (input.providerEventId) {
    const { error: eventUpdateError } = await admin
      .from('store_payment_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('provider_event_id', input.providerEventId);
    if (eventUpdateError) throw eventUpdateError;
  }

  return { duplicate: false, orderId: order.id };
}

export async function revokeEntitlementsForRefund(input: {
  providerPaymentId: string;
  refundReference: string;
  refundAmountPaise: number;
}) {
  const admin = createAdminClient();
  if (!Number.isInteger(input.refundAmountPaise) || input.refundAmountPaise <= 0) throw new Error('Refund amount is invalid.');
  const { data: payment, error: paymentError } = await admin
    .from('store_payments')
    .select('id,order_id,amount_paise')
    .eq('provider_payment_id', input.providerPaymentId)
    .single();
  if (paymentError) throw paymentError;

  const { error: refundInsertError } = await admin.from('store_refunds').insert({
    payment_id: payment.id,
    provider_refund_id: input.refundReference,
    amount_paise: input.refundAmountPaise,
    status: 'processed',
    processed_at: new Date().toISOString(),
  });
  if (refundInsertError?.code === '23505') return { revoked: 0, duplicate: true, partial: false };
  if (refundInsertError) throw refundInsertError;

  const { data: previousRefunds, error: refundsError } = await admin
    .from('store_refunds')
    .select('amount_paise')
    .eq('payment_id', payment.id)
    .eq('status', 'processed');
  if (refundsError) throw refundsError;
  const refundedTotal = (previousRefunds ?? []).reduce((total, refund) => total + Number(refund.amount_paise), 0);
  const isFullRefund = refundedTotal >= Number(payment.amount_paise);

  if (!isFullRefund) {
    const { error } = await admin.from('store_payments').update({ status: 'partially_refunded' }).eq('id', payment.id);
    if (error) throw error;
    const { error: orderError } = await admin.from('store_orders').update({ status: 'partially_refunded' }).eq('id', payment.order_id);
    if (orderError) throw orderError;
    return { revoked: 0, duplicate: false, partial: true };
  }

  const { data: entitlements, error: entitlementError } = await admin
    .from('store_entitlements')
    .select('id,customer_id,product_id,access_id')
    .eq('payment_id', payment.id)
    .eq('status', 'active');
  if (entitlementError) throw entitlementError;

  for (const entitlement of entitlements ?? []) {
    const { error } = await admin
      .from('store_entitlements')
      .update({
        status: 'revoked',
        revoked_at: new Date().toISOString(),
        revocation_reason: 'Verified full Razorpay refund',
      })
      .eq('id', entitlement.id)
      .eq('status', 'active');
    if (error) throw error;

    const { count, error: remainingError } = await admin
      .from('store_entitlements')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', entitlement.customer_id)
      .eq('product_id', entitlement.product_id)
      .eq('status', 'active');
    if (remainingError) throw remainingError;

    if (!count) {
      const { error: accessError } = await admin
        .from('store_product_access')
        .update({
          status: 'revoked',
          revoked_at: new Date().toISOString(),
          revocation_reason: 'No remaining active entitlement after full refund',
        })
        .eq('id', entitlement.access_id)
        .eq('status', 'active');
      if (accessError) throw accessError;

      const { error: eventError } = await admin.from('store_product_access_events').upsert(
        {
          event_key: `access-revoke:${entitlement.id}:${input.refundReference}`,
          access_id: entitlement.access_id,
          action: 'revoke',
          source: 'refund',
          source_reference: input.refundReference,
          reason: 'No remaining active entitlement after full refund',
        },
        { onConflict: 'event_key', ignoreDuplicates: true }
      );
      if (eventError) throw eventError;
    }
  }

  const { error: paymentUpdateError } = await admin
    .from('store_payments')
    .update({ status: 'refunded', refunded_at: new Date().toISOString() })
    .eq('id', payment.id);
  if (paymentUpdateError) throw paymentUpdateError;
  const { error: orderUpdateError } = await admin
    .from('store_orders')
    .update({ status: 'refunded' })
    .eq('id', payment.order_id);
  if (orderUpdateError) throw orderUpdateError;

  return { revoked: entitlements?.length ?? 0, duplicate: false, partial: false };
}
