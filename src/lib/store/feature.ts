import 'server-only';

import { NextResponse } from 'next/server';
import { isIsolatedRazorpayTestEnvironment } from '@/lib/store/test-environment';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';
export const STORE_CATALOG_DISABLED_MESSAGE = 'The public Digital Store catalog is not enabled in this environment.';
export const STORE_CATALOG_ADMIN_DISABLED_MESSAGE = 'Digital Store catalog administration is not enabled in this environment.';

/**
 * Full Store access includes checkout, payments, entitlements, downloads and
 * admin operations. This release is Test Mode-only, so the explicit feature
 * flag is also subject to the separate-database isolation guard. A copied
 * `STORE_ENABLED=true` cannot turn checkout on against the production project.
 */
export function isStoreEnabled() {
  return process.env.STORE_ENABLED === 'true' && isIsolatedRazorpayTestEnvironment();
}

/**
 * Catalog-only production access is a separate, non-payment gate. It is
 * intentionally valid only on Vercel Production, so a copied setting cannot
 * accidentally expose a real catalog from a Preview deployment.
 */
export function isStoreCatalogEnabled() {
  return process.env.STORE_CATALOG_ENABLED === 'true' && process.env.VERCEL_ENV === 'production';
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
