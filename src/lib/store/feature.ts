import 'server-only';

import { NextResponse } from 'next/server';
import { isIsolatedRazorpayTestEnvironment } from '@/lib/store/test-environment';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';
export const STORE_CATALOG_DISABLED_MESSAGE = 'The public Digital Store catalog is not enabled in this environment.';
export const STORE_CATALOG_ADMIN_DISABLED_MESSAGE = 'Digital Store catalog administration is not enabled in this environment.';

/**
 * Legacy full-Store routes stay fail-closed. Test Mode uses explicit dual-
 * backend routes below, so a copied `STORE_ENABLED=true` can never make a
 * Production-bound commerce route process an isolated Test transaction.
 */
export function isStoreEnabled() {
  const legacyFullStoreEnabled = process.env.STORE_ENABLED === 'true' && isIsolatedRazorpayTestEnvironment();
  // Once the dual-backend flag is on, the legacy routes must never fall back
  // to their Production-bound admin client. Test traffic uses explicit routes.
  return legacyFullStoreEnabled && process.env.STORE_TEST_CHECKOUT_ENABLED !== 'true';
}

/**
 * Same-domain Test Mode is deliberately independent of STORE_ENABLED. The
 * Production deployment keeps STORE_ENABLED=false; only the explicit Test
 * routes can use the isolated Test Supabase client.
 */
export function isTestStoreEnabled() {
  return process.env.STORE_TEST_CHECKOUT_ENABLED === 'true' && isIsolatedRazorpayTestEnvironment();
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
