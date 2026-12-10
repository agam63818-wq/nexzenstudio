import 'server-only';

import { NextResponse } from 'next/server';
import { getRazorpayMode, isRazorpayConfigValid } from '@/lib/store/razorpay';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';
export const STORE_CATALOG_DISABLED_MESSAGE = 'The public Digital Store catalog is not enabled in this environment.';
export const STORE_CATALOG_ADMIN_DISABLED_MESSAGE = 'Digital Store catalog administration is not enabled in this environment.';

/**
 * Preview-only persisted Test commerce is an explicit staging gate. It cannot
 * activate in Production, requires the separate Preview catalog opt-in, and
 * requires the server-only values needed for checkout, webhooks and delivery.
 */
export function isStoreTestCommerceEnabled() {
  if (process.env.STORE_TEST_COMMERCE_ENABLED !== 'true') return false;
  if (process.env.STORE_ENABLED !== 'false' || process.env.VERCEL_ENV !== 'preview') return false;
  if (process.env.STORE_CATALOG_ENABLED !== 'true' || process.env.STORE_PREVIEW_CATALOG_ENABLED !== 'true') return false;
  if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) return false;
  if (!process.env.STORE_GUEST_CLAIM_PEPPER || process.env.STORE_GUEST_CLAIM_PEPPER.length < 32) return false;
  if (process.env.STORE_PRIVATE_BUCKET !== 'store-private') return false;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!siteUrl) return false;
  try {
    if (new URL(siteUrl).protocol !== 'https:') return false;
  } catch {
    return false;
  }

  try {
    return getRazorpayMode() === 'test' && isRazorpayConfigValid();
  } catch {
    return false;
  }
}

/**
 * Full commerce is Production Live Mode by default. The only non-Live
 * exception is the explicit Preview-only persisted Test gate above, which is
 * intended for an isolated staging Supabase project and Test credentials.
 */
export function isStoreEnabled() {
  if (isStoreTestCommerceEnabled()) return true;
  if (process.env.STORE_ENABLED !== 'true') return false;
  try {
    return getRazorpayMode() === 'live' && isRazorpayConfigValid();
  } catch {
    return false;
  }
}

/**
 * Catalog-only access is separate from commerce. Production keeps the existing
 * `STORE_CATALOG_ENABLED` gate; Preview requires a second explicit opt-in so a
 * copied Production setting cannot expose a catalog accidentally. The Preview
 * opt-in is for a separately configured staging Supabase project only.
 */
export function isStoreCatalogEnabled() {
  if (process.env.STORE_CATALOG_ENABLED === 'true' && process.env.VERCEL_ENV === 'production') return true;
  return process.env.STORE_CATALOG_ENABLED === 'true'
    && process.env.VERCEL_ENV === 'preview'
    && process.env.STORE_PREVIEW_CATALOG_ENABLED === 'true';
}

/** Public catalog routes may be enabled without enabling any purchase path. */
export function isPublicStoreEnabled() {
  return isStoreEnabled() || isStoreCatalogEnabled();
}

/** Catalog administration still requires an authenticated user in `admins`. */
export function isStoreCatalogAdminEnabled() {
  return isStoreEnabled() || isStoreCatalogEnabled();
}

export function assertStoreEnabled() {
  if (!isStoreEnabled()) throw new Error(STORE_DISABLED_MESSAGE);
}

export function storeCatalogAdminDisabledResponse() {
  return NextResponse.json(
    { error: STORE_CATALOG_ADMIN_DISABLED_MESSAGE },
    {
      status: 503,
      headers: {
        'Cache-Control': 'no-store',
        'Retry-After': '3600',
      },
    },
  );
}

export function storeDisabledResponse() {
  return NextResponse.json(
    { error: STORE_DISABLED_MESSAGE },
    {
      status: 503,
      headers: {
        'Cache-Control': 'no-store',
        'Retry-After': '3600',
      },
    },
  );
}
