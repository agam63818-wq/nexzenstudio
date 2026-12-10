import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatINR, type StorePreviewImage } from '@/lib/store/mock-data';
import { hashOpaqueToken, normalizeEmail, isValidEmail, sha256Hex } from '@/lib/store/security';
import { recordStoreAnalyticsEvent } from '@/lib/store/analytics';
import { calculateCouponDiscount, isManagedProductPath } from '@/lib/store/rules';
import { getRazorpayConfig, razorpayModeLabel, RAZORPAY_TEST_PRODUCT_PRICE_PAISE, RAZORPAY_TEST_PRODUCT_SLUG } from '@/lib/store/razorpay';
import { isStoreTestCommerceEnabled } from '@/lib/store/feature';
import { MAX_PRIVATE_DELIVERY_BYTES, PRIVATE_BUCKET, PRIVATE_MIME } from '@/lib/store/asset-policy';
import { isHttpsUrl } from '@/lib/store/url-policy';
import { isProductImageMarker, parseProductImageMarker } from '@/lib/store/product-image';

export { calculateCouponDiscount } from '@/lib/store/rules';
export { getRazorpayConfig } from '@/lib/store/razorpay';

const DEFAULT_CURRENCY = 'INR';
const RAZORPAY_API = 'https://api.razorpay.com/v1';

export function isStorePreviewFallbackAllowed() {
  // Vercel Preview builds use NODE_ENV=production too. Keep the mock catalog
  // opt-in scoped to Vercel's non-production Preview environment explicitly.
  return process.env.VERCEL_ENV === 'preview' && process.env.STORE_ALLOW_MOCK_FALLBACK === 'true';
}

function errorText(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return String(error ?? '');
}

export function getStoreDataDiagnostic(error: unknown) {
  const message = errorText(error).toLowerCase();
  if (message.includes('supabase service-role') || message.includes('supabase public') || message.includes('next_public_supabase') || message.includes('supabase_service_role_key')) {
    return 'The Digital Store cannot reach Supabase because its server configuration is incomplete. Configure the Preview Supabase URL, public key and server-only service-role key; secret values are never shown here.';
  }
  if (message.includes('store_products') || message.includes('schema cache') || (message.includes('relation') && message.includes('does not exist'))) {
    return 'The Digital Store database schema is not available in this environment. The public store_products table and related store tables are still pending in staging; no database changes were attempted.';
  }
  return 'The Digital Store catalog could not be loaded. Check the Preview Supabase configuration and staging Store schema, then try again.';
}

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

export type CheckoutInput = {
  items: Array<{ slug: string; quantity?: number }>;
  customerName?: string;
  email?: string;
  customerPhone?: string;
  couponCode?: string;
  /** Optional published sales-page context. Direct product checkout omits it. */
  salesPageSlug?: string;
  idempotencyKey?: string;
  rateLimitKey?: string;
};

export type StoreCouponRecord = {
  id: string;
  code: string;
  discount_type: 'fixed' | 'percent';
  discount_value: number;
  min_subtotal_paise: number;
  max_redemptions: number | null;
  redeemed_count: number;
  product_id: string | null;
  starts_at: string | null;
  expires_at: string | null;
  status: 'active' | 'paused' | 'archived';
};

type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
};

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

function isMissingAuthSession(error: unknown) {
  return Boolean(
    error
      && typeof error === 'object'
      && 'name' in error
      && error.name === 'AuthSessionMissingError',
  );
}

async function currentUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  // Supabase returns AuthSessionMissingError when getUser() is called without
  // cookies. That is the expected anonymous checkout path, not a checkout
  // failure. Preserve every other auth/configuration error.
  if (error && !isMissingAuthSession(error)) throw error;
  return data.user;
}

function validateIdempotencyKey(value: string | undefined) {
  const key = String(value ?? '').trim();
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(key)) {
    throw new Error('A valid checkout idempotency key is required.');
  }
  return key;
}

export function normalizeCustomerName(value: string | undefined) {
  if (typeof value !== 'string') {
    throw new Error('Enter your full name (2–100 characters).');
  }
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name || name.length < 2 || name.length > 100) {
    throw new Error('Enter your full name (2–100 characters).');
  }
  return name;
}

export function normalizeIndianPhone(value: string | undefined) {
  const phone = String(value ?? '').trim().replace(/[^0-9]/g, '');
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  return phone;
}

function normalizeCouponCode(value: string | undefined) {
  const code = String(value ?? '').trim().toUpperCase();
  if (!code) return null;
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) throw new Error('Coupon codes use 3–32 letters, numbers, hyphens or underscores.');
  return code;
}

function normalizeSalesPageSlug(value: string | undefined) {
  const slug = String(value ?? '').trim();
  if (!slug) return null;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('The sales-page checkout context is invalid.');
  return slug;
}

function checkoutRequestHash(
  requested: Map<string, number>,
  couponCode: string | null,
  salesPageSlug: string | null,
  customer: { name: string; email: string; phone: string },
) {
  return sha256Hex(JSON.stringify({
    items: [...requested.entries()].sort(([left], [right]) => left.localeCompare(right)),
    couponCode,
    salesPageSlug,
    customer,
  }));
}

async function assertSalesPageCheckoutContext(
  admin: ReturnType<typeof createAdminClient>,
  salesPageSlug: string,
  productIds: string[],
) {
  const { data: page, error: pageError } = await admin
    .from('store_sales_pages')
    .select('id,status')
    .eq('slug', salesPageSlug)
    .maybeSingle();
  if (pageError) throw pageError;
  if (!page || page.status !== 'published') throw new Error('This sales page is no longer published. Start from a currently published page.');

  const { data: blocks, error: blockError } = await admin
    .from('store_sales_page_blocks')
    .select('id,block_type')
    .eq('page_id', page.id);
  if (blockError) throw blockError;
  const productBlockIds = (blocks ?? []).filter((block) => block.block_type === 'product_grid').map((block) => block.id);
  if (!productBlockIds.length) throw new Error('This sales page no longer has a purchasable product collection.');

  const { data: links, error: linkError } = await admin
    .from('store_sales_page_block_products')
    .select('product_id')
    .in('block_id', productBlockIds)
    .in('product_id', productIds);
  if (linkError) throw linkError;
  const linkedProductIds = new Set((links ?? []).map((link) => link.product_id));
  if (linkedProductIds.size !== productIds.length) {
    throw new Error('One or more products are no longer available through this sales page.');
  }
}

function checkoutIdentityHash(identity: string) {
  return sha256Hex(`checkout-identity:${identity}`);
}

function checkoutRateKey(identity: string, requestKey: string) {
  return `checkout:${identity}:${requestKey || 'unknown-client'}`;
}

const STORE_PRODUCT_COLUMNS = 'id,slug,title,eyebrow,short_description,description,category,price_paise,compare_at_paise,currency,product_kind,format_label,delivery_label,accent,badge,featured,tags,cover_path,status';

export async function getPublishedStoreProducts() {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_products')
    .select(STORE_PRODUCT_COLUMNS)
    .eq('status', 'published')
    .eq('currency', DEFAULT_CURRENCY)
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
    .eq('currency', DEFAULT_CURRENCY)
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
  return (data ?? []).filter((item) => !isProductImageMarker(item.description) && (!item.external_url || isHttpsUrl(item.external_url)));
}

/** Public image rows are delivery records only for persistence compatibility.
 * They are rendered as a gallery, never as buyer delivery items. */
export async function getPublicProductPreviewImages(productId: string): Promise<StorePreviewImage[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_product_delivery_items')
    .select('title,description,external_url')
    .eq('product_id', productId)
    .eq('access_mode', 'public_preview')
    .order('sort_order');
  if (error) throw error;

  return (data ?? []).flatMap((item) => {
    const metadata = parseProductImageMarker(item.description);
    if (!metadata) return [];
    const managedPath = metadata.path && isManagedProductPath(metadata.path, productId, 'public') ? metadata.path : null;
    const managedUrl = managedPath ? getPublicAssetUrl(managedPath) : null;
    const externalUrl = isHttpsUrl(item.external_url) ? item.external_url : null;
    const url = managedUrl ?? externalUrl;
    return url ? [{ url, alt: metadata.alt ?? item.title, title: item.title }] : [];
  });
}

export async function getPublicProductFeatures(productId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('store_product_features')
    .select('label')
    .eq('product_id', productId)
    .order('sort_order');
  if (error) throw error;
  return (data ?? []).map((feature) => feature.label);
}

export async function getPublishedProductComponents(productId: string) {
  const admin = createAdminClient();
  const { data: links, error: linkError } = await admin
    .from('store_product_components')
    .select('component_product_id,sort_order')
    .eq('bundle_product_id', productId)
    .order('sort_order');
  if (linkError) throw linkError;
  const ids = (links ?? []).map((link) => link.component_product_id);
  if (!ids.length) return [];
  const { data: products, error: productError } = await admin
    .from('store_products')
    .select('id,slug,title,status')
    .in('id', ids)
    .eq('status', 'published');
  if (productError) throw productError;
  const byId = new Map((products ?? []).map((product) => [product.id, product]));
  return (links ?? []).flatMap((link) => {
    const product = byId.get(link.component_product_id);
    return product ? [{ slug: product.slug, title: product.title }] : [];
  });
}

/**
 * A published catalog row is not enough to make a paid product purchasable.
 * Recheck every buyer-only delivery at checkout so an old published row cannot
 * sell a product whose private object was never linked, was deleted, or was
 * accidentally placed outside the product-managed store-private prefix.
 */
async function assertPurchasableDelivery(
  admin: ReturnType<typeof createAdminClient>,
  products: Array<Pick<StoreProductRecord, 'id' | 'slug'>>,
) {
  const productIds = products.map((product) => product.id);
  const { data: deliveryItems, error } = await admin
    .from('store_product_delivery_items')
    .select('product_id,item_type,access_mode,object_path,external_url,text_content,mime_type,size_bytes')
    .in('product_id', productIds)
    .order('sort_order');
  if (error) throw error;

  const byProduct = new Map<string, typeof deliveryItems>();
  for (const item of deliveryItems ?? []) {
    if (item.external_url && !isHttpsUrl(item.external_url)) {
      throw new Error('A delivery URL is not a valid HTTPS URL.');
    }
    const current = byProduct.get(item.product_id) ?? [];
    current.push(item);
    byProduct.set(item.product_id, current);
  }

  for (const product of products) {
    const buyerItems = (byProduct.get(product.id) ?? []).filter((item) => item.access_mode === 'buyer_only');
    if (!buyerItems.length) throw new Error(`Product ${product.slug} has no buyer-only delivery configured.`);

    for (const item of buyerItems) {
      if (item.item_type === 'file') {
        const mimeType = String(item.mime_type ?? '').trim().toLowerCase();
        const sizeBytes = Number(item.size_bytes);
        if (
          !item.object_path
          || !isManagedProductPath(item.object_path, product.id, 'private')
          || !PRIVATE_MIME.has(mimeType)
          || !Number.isInteger(sizeBytes)
          || sizeBytes < 1
          || sizeBytes > MAX_PRIVATE_DELIVERY_BYTES
        ) {
          throw new Error(`Product ${product.slug} has an invalid private delivery record.`);
        }

        const { data: objectInfo, error: objectError } = await admin.storage.from(PRIVATE_BUCKET).info(item.object_path);
        const actualSize = Number(objectInfo?.size);
        const actualMime = String(objectInfo?.contentType ?? '').trim().toLowerCase();
        if (objectError || !objectInfo || actualSize !== sizeBytes || actualMime !== mimeType) {
          throw new Error(`Product ${product.slug} has no verified private delivery object.`);
        }
      } else if (item.item_type === 'text') {
        if (!item.text_content?.trim()) throw new Error(`Product ${product.slug} has an empty buyer-only delivery item.`);
      } else if (item.item_type === 'link' || item.item_type === 'embed') {
        try {
          if (!isHttpsUrl(item.external_url)) throw new Error();
        } catch {
          throw new Error(`Product ${product.slug} has an invalid buyer-only delivery URL.`);
        }
      } else {
        throw new Error(`Product ${product.slug} has an invalid buyer-only delivery type.`);
      }
    }
  }
}

export function getPublicAssetUrl(path: string | null) {
  if (!path) return null;
  // HTTPS links are allowed for public visuals, but never for buyer delivery.
  if (isHttpsUrl(path)) return path;
  const rawPath = String(path);
  if (!/^products\/[^/]+\/public\/[^/]+$/.test(rawPath) || rawPath.includes('..') || rawPath.startsWith('/')) return null;
  const admin = createAdminClient();
  return admin.storage.from('store-public').getPublicUrl(rawPath).data.publicUrl;
}

export function storeProductToMockProduct(product: StoreProductRecord, previewTitles?: string[], coverUrl?: string | null, features?: string[], bundleComponents?: Array<{ slug: string; title: string }>, previewImages?: StorePreviewImage[]) {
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
    includes: features?.length ? features : ['Product contents are described on this page', 'Format and delivery follow the product record'],
    deliveryItems: previewTitles?.length ? previewTitles : [product.delivery_label ?? 'Delivery details are shown on this page'],
    tags: product.tags ?? [],
    coverUrl: coverUrl ?? undefined,
    coverIsExternal: isHttpsUrl(product.cover_path),
    previewImages: previewImages ?? [],
    bundleComponents: bundleComponents?.length ? bundleComponents : undefined,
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

  // Validate the mode/key/environment pair before any customer, idempotency or
  // order write. The isolated Test payment flow uses separate routes and never
  // enters this customer-commerce path.
  const razorpayConfig = getRazorpayConfig();
  const persistedTestCommerce = isStoreTestCommerceEnabled();
  if (razorpayConfig.mode !== 'live' && !persistedTestCommerce) {
    throw new Error('Customer checkout requires RAZORPAY_MODE=live. Use the isolated Test payment flow in Preview or Development.');
  }
  const customerName = normalizeCustomerName(input.customerName);
  const customerPhone = normalizeIndianPhone(input.customerPhone);
  const idempotencyKey = validateIdempotencyKey(input.idempotencyKey);
  const user = await currentUser();
  // A customer may check out as a guest. An existing Auth session is used only
  // when present so a completed order can remain linked to that account.
  const submittedEmail = normalizeEmail(input.email ?? '');
  if (!isValidEmail(submittedEmail) && !user?.email) throw new Error('A valid email address is required.');
  const email = normalizeEmail(user?.email ?? submittedEmail);
  if (!isValidEmail(email)) throw new Error('A valid email address is required.');

  const requested = new Map<string, number>();
  for (const item of input.items) {
    const slug = String(item.slug ?? '').trim();
    const quantity = Number(item.quantity ?? 1);
    if (!slug || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error('Invalid product selection.');
    }
    const nextQuantity = (requested.get(slug) ?? 0) + quantity;
    if (nextQuantity > 10) throw new Error('A product quantity cannot exceed 10.');
    requested.set(slug, nextQuantity);
  }

  if (persistedTestCommerce && (requested.size !== 1 || !requested.has(RAZORPAY_TEST_PRODUCT_SLUG) || requested.get(RAZORPAY_TEST_PRODUCT_SLUG) !== 1)) {
    throw new Error('Preview Test commerce is limited to the approved Kaggle Free TPU Setup Guide.');
  }

  const admin = createAdminClient();
  const identity = user?.id ?? email;
  const salesPageSlug = normalizeSalesPageSlug(input.salesPageSlug);
  const couponCode = normalizeCouponCode(input.couponCode);
  const requestHash = checkoutRequestHash(requested, couponCode, salesPageSlug, { name: customerName, email, phone: customerPhone });
  const rateKey = checkoutRateKey(identity, input.rateLimitKey ?? 'unknown-client');
  const { data: rateAllowed, error: rateError } = await admin.rpc('store_consume_guest_claim_rate_limit', {
    p_key_hash: hashOpaqueToken(rateKey),
    p_limit: 10,
    p_window_seconds: 900,
  });
  if (rateError) throw rateError;
  if (rateAllowed !== true) throw new Error('Too many checkout attempts. Please wait before trying again.');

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
  if (persistedTestCommerce && (Number(products[0]?.price_paise) !== RAZORPAY_TEST_PRODUCT_PRICE_PAISE || products[0]?.currency !== DEFAULT_CURRENCY)) {
    throw new Error('The approved Preview Test product must be priced at ₹60 in INR.');
  }

  if (persistedTestCommerce && (salesPageSlug || couponCode)) {
    throw new Error('Preview Test commerce accepts direct product checkout only.');
  }

  if (salesPageSlug) {
    await assertSalesPageCheckoutContext(admin, salesPageSlug, products.map((product) => product.id));
  }

  const bundleIds = products.filter((product) => product.product_kind === 'bundle').map((product) => product.id);
  const { data: componentRows, error: componentError } = bundleIds.length
    ? await admin
      .from('store_product_components')
      .select('bundle_product_id,component_product_id,quantity,sort_order')
      .in('bundle_product_id', bundleIds)
      .order('sort_order')
    : { data: [], error: null };
  if (componentError) throw componentError;

  const componentIds = [...new Set((componentRows ?? []).map((component) => component.component_product_id))];
  const { data: componentProducts, error: componentProductsError } = componentIds.length
    ? await admin.from('store_products').select('id,slug,title,status').in('id', componentIds)
    : { data: [], error: null };
  if (componentProductsError) throw componentProductsError;
  const componentById = new Map((componentProducts ?? []).map((component) => [component.id, component]));
  const snapshotsByBundle = new Map<string, Array<{ component_product_id: string; title_snapshot: string; quantity: number; sort_order: number }>>();
  for (const bundleId of bundleIds) {
    const rows = (componentRows ?? []).filter((component) => component.bundle_product_id === bundleId);
    if (!rows.length || rows.some((component) => !componentById.get(component.component_product_id) || componentById.get(component.component_product_id)?.status !== 'published')) {
      throw new Error('One or more bundle components are unavailable.');
    }
    snapshotsByBundle.set(bundleId, rows.map((component) => ({
      component_product_id: component.component_product_id,
      title_snapshot: componentById.get(component.component_product_id)!.title,
      quantity: Number(component.quantity),
      sort_order: Number(component.sort_order),
    })));
  }

  await assertPurchasableDelivery(admin, [
    ...products.map((product) => ({ id: product.id, slug: product.slug })),
    ...(componentProducts ?? []).map((product) => ({ id: product.id, slug: product.slug })),
  ]);

  const customer = await ensureCustomer(email, user?.id);
  let coupon: StoreCouponRecord | null = null;
  let discountPaise = 0;

  // Claim the idempotency key before checking mutable coupon redemption state.
  // A retry of a successful coupon checkout must return its original provider
  // order instead of being rejected because the coupon is now reserved or
  // exhausted. The first request still performs every coupon check below.
  const { data: idempotencyRows, error: idempotencyError } = await admin.rpc('store_claim_checkout_idempotency', {
    p_identity_hash: checkoutIdentityHash(identity),
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_ttl_seconds: 900,
  });
  if (idempotencyError) throw idempotencyError;
  const idempotency = Array.isArray(idempotencyRows) ? idempotencyRows[0] : idempotencyRows;
  if (!idempotency?.state) throw new Error('Checkout idempotency could not be established.');
  if (idempotency.state === 'conflict') throw new Error('This checkout key was already used for a different cart.');
  if (idempotency.state === 'in_progress') throw new Error('This checkout request is already in progress.');

  const buildResult = (order: { id: string; provider_order_id: string; total_paise: number; currency: string; discount_paise?: number }) => {
    return {
      localOrderId: order.id,
      providerOrderId: order.provider_order_id,
      amountPaise: Number(order.total_paise),
      discountPaise: Number(order.discount_paise ?? discountPaise),
      currency: order.currency,
      keyId: razorpayConfig.keyId,
      mode: razorpayConfig.mode,
      modeLabel: razorpayModeLabel(razorpayConfig.mode),
      displayAmount: formatINR(Number(order.total_paise)),
    };
  };

  if (idempotency?.state === 'existing' && idempotency.order_id) {
    const { data: existingOrder, error: existingOrderError } = await admin
      .from('store_orders')
      .select('id,provider_order_id,total_paise,discount_paise,currency,status')
      .eq('id', idempotency.order_id)
      .single();
    if (existingOrderError) throw existingOrderError;
    if (!existingOrder.provider_order_id) {
      throw new Error(existingOrder.status === 'pending' ? 'The previous checkout request is still in progress. Try again shortly.' : 'The previous checkout attempt failed. Start a new checkout.');
    }
    if (existingOrder.status === 'failed') throw new Error('The previous checkout attempt failed. Start a new checkout.');
    return buildResult(existingOrder as { id: string; provider_order_id: string; total_paise: number; currency: string });
  }

  if (couponCode) {
    const { data: couponRow, error: couponError } = await admin
      .from('store_coupons')
      .select('id,code,discount_type,discount_value,min_subtotal_paise,max_redemptions,redeemed_count,product_id,starts_at,expires_at,status')
      .eq('code', couponCode)
      .eq('status', 'active')
      .maybeSingle();
    if (couponError) throw couponError;
    if (!couponRow) throw new Error('Coupon is invalid, paused or expired.');
    const activeCoupon = couponRow as StoreCouponRecord;
    coupon = activeCoupon;
    const now = Date.now();
    if (activeCoupon.starts_at && new Date(activeCoupon.starts_at).getTime() > now) throw new Error('Coupon is not active yet.');
    if (activeCoupon.expires_at && new Date(activeCoupon.expires_at).getTime() <= now) throw new Error('Coupon has expired.');
    if (activeCoupon.max_redemptions !== null && Number(activeCoupon.redeemed_count) >= Number(activeCoupon.max_redemptions)) throw new Error('Coupon redemption limit has been reached.');
    if (activeCoupon.product_id && !products.some((product) => product.id === activeCoupon.product_id)) throw new Error('Coupon does not apply to this product.');
    const previousUse = await admin
      .from('store_coupon_redemptions')
      .select('order_id')
      .eq('coupon_id', activeCoupon.id)
      .eq('customer_id', customer.id)
      .maybeSingle();
    if (previousUse.error) throw previousUse.error;
    if (previousUse.data) throw new Error('This coupon has already been used for this customer.');
    const subtotalForCoupon = products.reduce((sum, product) => sum + Number(product.price_paise) * (requested.get(product.slug) ?? 1), 0);
    discountPaise = calculateCouponDiscount(activeCoupon, subtotalForCoupon);
    if (!discountPaise) throw new Error('Coupon conditions are not met for this order.');
  }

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
  if (coupon && discountPaise !== calculateCouponDiscount(coupon, subtotal)) {
    throw new Error('Coupon pricing changed while preparing checkout. Please try again.');
  }
  const totalPaise = subtotal - discountPaise;
  const orderPayload: Record<string, unknown> = {
    customer_id: customer.id,
    currency: DEFAULT_CURRENCY,
    subtotal_paise: subtotal,
    discount_paise: discountPaise,
    total_paise: totalPaise,
    customer_name: customerName,
    customer_phone: customerPhone,
    email_snapshot: email,
    status: 'pending',
  };
  if (coupon) {
    orderPayload.coupon_id = coupon.id;
    orderPayload.coupon_code_snapshot = coupon.code;
  }
  const { data: order, error: orderError } = await admin
    .from('store_orders')
    .insert(orderPayload)
    .select('id,total_paise,currency')
    .single();
  if (orderError) throw orderError;

  const { data: bound, error: bindError } = await admin.rpc('store_bind_checkout_idempotency', {
    p_identity_hash: checkoutIdentityHash(identity),
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
    p_order_id: order.id,
  });
  if (bindError || bound !== true) {
    await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
    throw bindError ?? new Error('Checkout idempotency claim was lost before order binding.');
  }

  const { data: insertedItems, error: itemError } = await admin.from('store_order_items').insert(
    items.map((item) => ({ ...item, order_id: order.id }))
  ).select('id,product_id');
  if (itemError) {
    await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
    throw itemError;
  }

  const componentSnapshots = (insertedItems ?? []).flatMap((item) => (snapshotsByBundle.get(item.product_id) ?? []).map((component) => ({
    ...component,
    order_item_id: item.id,
  })));
  if (componentSnapshots.length) {
    const { error: snapshotError } = await admin.from('store_order_item_components').insert(componentSnapshots);
    if (snapshotError) {
      await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      throw snapshotError;
    }
  }

  if (couponCode && discountPaise > 0) {
    const { error: reserveError } = await admin.rpc('store_reserve_coupon', {
      p_code: couponCode,
      p_customer_id: customer.id,
      p_order_id: order.id,
      p_subtotal_paise: subtotal,
      p_discount_paise: discountPaise,
    });
    if (reserveError) {
      await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      throw reserveError;
    }
  }

  try {
    const razorpayOrder = await razorpayRequest<{ id: string }>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(order.total_paise),
        currency: order.currency,
        receipt: order.id,
        notes: {
          nexzen_order_id: order.id,
          checkout_mode: razorpayConfig.mode,
          checkout_label: razorpayModeLabel(razorpayConfig.mode),
        },
      }),
    });

    const { data: updatedOrder, error: updateError } = await admin
      .from('store_orders')
      .update({ provider_order_id: razorpayOrder.id })
      .eq('id', order.id)
      .select('id,provider_order_id,total_paise,discount_paise,currency')
      .single();
    if (updateError) throw updateError;

    return buildResult(updatedOrder as { id: string; provider_order_id: string; total_paise: number; currency: string });
  } catch (error) {
    await admin.from('store_orders').update({ status: 'failed' }).eq('id', order.id).eq('status', 'pending');
    throw error;
  }
}

export async function fetchRazorpayPayment(paymentId: string) {
  return razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

export type RazorpayRefund = {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
};

export async function createRazorpayRefund(paymentId: string, amountPaise: number) {
  if (!paymentId.trim() || !Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('A valid payment and refund amount are required.');
  }
  return razorpayRequest<RazorpayRefund>(`/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST',
    body: JSON.stringify({ amount: amountPaise, speed: 'normal' }),
  });
}

export async function grantEntitlement(input: {
  orderItemId: string | null;
  paymentId: string | null;
  customerId: string;
  productId: string;
  sourceType: 'purchase' | 'bundle' | 'manual' | 'migration';
  sourceReference: string;
  grantKey: string;
  grantedBy?: string | null;
  grantReason?: string | null;
  approvalReference?: string | null;
  eventSource?: 'order' | 'manual' | 'migration' | 'refund' | 'system' | 'account_link';
  eventReason?: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('store_grant_entitlement', {
    p_order_item_id: input.orderItemId,
    p_payment_id: input.paymentId,
    p_customer_id: input.customerId,
    p_product_id: input.productId,
    p_source_type: input.sourceType,
    p_source_reference: input.sourceReference,
    p_grant_key: input.grantKey,
    p_granted_by: input.grantedBy ?? null,
    p_grant_reason: input.grantReason ?? null,
    p_approval_reference: input.approvalReference ?? null,
    p_event_source: input.eventSource ?? null,
    p_event_reason: input.eventReason ?? null,
    p_metadata: input.metadata ?? {},
  });
  if (error) throw error;
  const result = Array.isArray(data) ? data[0] : data;
  if (!result) throw new Error('Entitlement grant did not return a result.');
  return result as { entitlement_id: string; access_id: string; active: boolean; created: boolean };
}

async function targetProductsForOrderItem(item: { id: string; product_id: string; product_kind_snapshot: string }) {
  if (item.product_kind_snapshot !== 'bundle') return [{ id: item.product_id, sourceType: 'purchase' as const }];

  const admin = createAdminClient();
  const { data: components, error } = await admin
    .from('store_order_item_components')
    .select('component_product_id,quantity,sort_order')
    .eq('order_item_id', item.id)
    .order('sort_order');
  if (error) throw error;
  if (!components?.length) throw new Error('This order is missing its immutable bundle component snapshot.');
  return components.map((component) => ({ id: component.component_product_id, sourceType: 'bundle' as const }));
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
  const { data, error } = await admin.rpc('store_record_failed_payment', {
    p_provider_order_id: input.providerOrderId,
    p_provider_payment_id: input.providerPaymentId,
    p_provider_event_id: input.providerEventId ?? null,
    p_body_sha256: input.rawBodySha256 ?? sha256Hex(`${input.providerEventId ?? 'webhook'}:${input.providerPaymentId}`),
    p_amount_paise: input.amountPaise,
    p_currency: input.currency,
  });
  if (error) throw error;
  const result = (data ?? {}) as { duplicate?: boolean; orderId?: string };
  if (!result.orderId) throw new Error('Failed payment bookkeeping did not return an order.');
  return { duplicate: Boolean(result.duplicate), orderId: result.orderId };
}

export async function settleCapturedPayment(input: {
  localOrderId?: string;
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
  if (input.localOrderId && order.id !== input.localOrderId) throw new Error('The local order does not match the provider order.');
  if (['partially_refunded', 'refunded', 'cancelled'].includes(order.status)) throw new Error('A refunded or cancelled order cannot grant access again.');
  if (Number(order.total_paise) !== input.amountPaise || order.currency !== input.currency) {
    throw new Error('Payment amount or currency does not match the local order.');
  }

  const { data: items, error: itemsError } = await admin
    .from('store_order_items')
    .select('id,product_id,product_kind_snapshot')
    .eq('order_id', order.id);
  if (itemsError) throw itemsError;

  const entitlementItems: Array<{ order_item_id: string; product_id: string; source_type: 'purchase' | 'bundle'; grant_key: string }> = [];
  for (const item of items ?? []) {
    const targets = await targetProductsForOrderItem(item);
    for (const target of targets) {
      entitlementItems.push({
        order_item_id: item.id,
        product_id: target.id,
        source_type: target.sourceType,
        grant_key: `${item.id}:${target.id}`,
      });
    }
  }

  const { data, error } = await admin.rpc('store_settle_captured_payment', {
    p_provider_order_id: input.providerOrderId,
    p_provider_payment_id: input.providerPaymentId,
    p_provider_event_id: input.providerEventId ?? null,
    p_body_sha256: input.rawBodySha256 ?? sha256Hex(`${input.providerEventId ?? 'checkout'}:${input.providerPaymentId}`),
    p_amount_paise: input.amountPaise,
    p_currency: input.currency,
    p_signature_verified: input.signatureVerified,
    p_items: entitlementItems,
  });
  if (error) throw error;
  const result = (data ?? {}) as { duplicate?: boolean; orderId?: string };
  const settledOrderId = result.orderId ?? order.id;
  if (!result.duplicate) {
    void recordStoreAnalyticsEvent({
      eventType: 'purchase_success',
      visitorHash: sha256Hex(`purchase:${input.providerPaymentId}`),
      orderId: settledOrderId,
    }).catch((analyticsError) => console.warn('Purchase analytics event was not recorded:', analyticsError));
  }
  return { duplicate: Boolean(result.duplicate), orderId: settledOrderId };
}

export async function revokeEntitlementsForRefund(input: {
  providerPaymentId: string;
  refundReference: string;
  refundAmountPaise: number;
  status: 'created' | 'processed' | 'failed';
}) {
  if (!Number.isInteger(input.refundAmountPaise) || input.refundAmountPaise <= 0) throw new Error('Refund amount is invalid.');
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('store_record_refund_event', {
    p_provider_payment_id: input.providerPaymentId,
    p_provider_refund_id: input.refundReference,
    p_amount_paise: input.refundAmountPaise,
    p_status: input.status,
  });
  if (error) throw error;
  const result = (data ?? {}) as { revoked?: number; duplicate?: boolean; partial?: boolean; status?: string };
  return {
    revoked: Number(result.revoked ?? 0),
    duplicate: Boolean(result.duplicate),
    partial: Boolean(result.partial),
    status: result.status ?? input.status,
  };
}
