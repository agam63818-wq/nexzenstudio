import 'server-only';

import { NextResponse } from 'next/server';
import { isRazorpayConfigValid } from '@/lib/store/razorpay';
import { isTestPaymentConfigurationReady } from '@/lib/store/test-environment';

export const STORE_DISABLED_MESSAGE = 'The Digital Store is not enabled in this environment.';
export const STORE_CATALOG_DISABLED_MESSAGE = 'The public Digital Store catalog is not enabled in this environment.';
export const STORE_CATALOG_ADMIN_DISABLED_MESSAGE = 'Digital Store catalog administration is not enabled in this environment.';

/**
 * Legacy customer checkout remains disabled in this Test-verification release.
 * It cannot be activated by the Razorpay Test flag. Razorpay is hard-pinned to
 * Test Mode in this release, so this legacy customer-commerce gate stays closed
 * and cannot write provider Test payments into Production orders or entitlements.
 */
export function isStoreEnabled() {
  return process.env.STORE_ENABLED === 'true'
    && process.env.RAZORPAY_MODE?.trim().toLowerCase() === 'live'
    && isRazorpayConfigValid()
    && !isTestPaymentConfigurationReady();
}

/**
 * Catalog-only access is a separate, non-payment gate. It is valid on the
 * approved Vercel Production and Preview deployments so the owner can review
 * the storefront before merge. It never enables checkout, payments,
 * entitlements, downloads or commerce administration.
 */
export function isStoreCatalogEnabled() {
  return process.env.STORE_CATALOG_ENABLED === 'true'
    && (process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview');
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
