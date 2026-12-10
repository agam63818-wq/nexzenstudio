import 'server-only';

import { NextResponse } from 'next/server';
import { getRazorpayMode, isRazorpayConfigValid } from '@/lib/store/razorpay';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';
export const STORE_CATALOG_DISABLED_MESSAGE = 'The public Digital Store catalog is not enabled in this environment.';
export const STORE_CATALOG_ADMIN_DISABLED_MESSAGE = 'Digital Store catalog administration is not enabled in this environment.';

/**
 * Full commerce is a deliberate Production-only Live Mode gate. The exact
 * string comparison is the kill switch: any value other than "true" hides
 * checkout, orders, entitlements and downloads without disabling the catalog.
 * `isRazorpayConfigValid` also enforces the live key prefix, Vercel Production
 * environment and HTTPS site URL.
 */
export function isStoreEnabled() {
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
