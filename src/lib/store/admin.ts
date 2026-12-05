import 'server-only';

import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createTestAdminClient } from '@/lib/supabase/test-admin';
import { isStoreCatalogAdminEnabled, isStoreEnabled, STORE_CATALOG_ADMIN_DISABLED_MESSAGE, STORE_DISABLED_MESSAGE } from '@/lib/store/feature';
import { isTestBuyerEmailAllowed, isTestCheckoutConfigured } from '@/lib/store/test-environment';

async function authenticateStoreAdmin(adminClient: SupabaseClient = createAdminClient()) {
  const authClient = await createClient();
  const { data, error } = await authClient.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('Admin authentication is required.');

  const { data: admin, error: adminError } = await authClient
    .from('admins')
    .select('id')
    .eq('id', data.user.id)
    .maybeSingle();
  if (adminError) throw adminError;
  if (!admin) throw new Error('Admin authorization is required.');

  return { user: data.user, adminClient };
}

/** Full commerce administration. This remains disabled with checkout and payments. */
export async function requireStoreAdmin() {
  if (!isStoreEnabled()) throw new Error(STORE_DISABLED_MESSAGE);
  return authenticateStoreAdmin();
}

/** Catalog/page administration without enabling orders, payments or entitlements. */
export async function requireCatalogAdmin() {
  if (!isStoreCatalogAdminEnabled()) throw new Error(STORE_CATALOG_ADMIN_DISABLED_MESSAGE);
  return authenticateStoreAdmin();
}

/** Production Auth/admin authorization, but an isolated Test Supabase data plane. */
export async function requireTestCatalogAdmin() {
  if (!isTestCheckoutConfigured()) throw new Error('Test Mode is not configured.');
  const testAdmin = createTestAdminClient();
  const { user } = await authenticateStoreAdmin(testAdmin);
  if (!user.email_confirmed_at || !user.email || !isTestBuyerEmailAllowed(user.email)) {
    throw new Error('A confirmed, allowlisted Test Mode admin account is required.');
  }
  return { user, adminClient: testAdmin };
}

export function revalidateStore() {
  revalidatePath('/store');
  revalidatePath('/my-purchases');
  revalidatePath('/admin/store');
  revalidatePath('/admin/store/products');
  revalidatePath('/admin/store/pages');
  revalidatePath('/s/[slug]', 'page');
  revalidatePath('/p/[slug]', 'page');
}

export function formString(formData: FormData, key: string, fallback = '') {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : fallback;
}

export function formBoolean(formData: FormData, key: string) {
  const value = formData.get(key);
  return value === 'on' || value === 'true' || value === '1';
}

export function formInteger(formData: FormData, key: string, fallback = 0) {
  const value = Number(formString(formData, key));
  return Number.isInteger(value) ? value : fallback;
}

export function parseCsv(value: string) {
  return value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 50);
}

export function slugifyStore(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
}

export function assertStoreSlug(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Use lowercase letters, numbers and hyphens for the URL slug.');
}

export function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return 'Unexpected store error.';
}
