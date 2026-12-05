import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isTestCheckoutConfigured } from '@/lib/store/test-environment';

let cached: SupabaseClient | null = null;

/**
 * Server-only Test Mode commerce client. Production catalog/Auth clients stay
 * on the existing NEXT_PUBLIC_SUPABASE_URL path; this client is the only
 * client permitted to read or write Test Mode commerce data.
 */
export function createTestAdminClient() {
  if (cached) return cached;

  if (!isTestCheckoutConfigured()) {
    throw new Error('Test Supabase configuration is incomplete or not isolated.');
  }

  const url = process.env.STORE_TEST_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.STORE_TEST_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('Test Supabase server configuration is incomplete.');
  }

  cached = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  return cached;
}
