import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cached: SupabaseClient | null = null;

/**
 * The service-role client is server-only. Never import this module from a
 * Client Component or expose its key through a response.
 */
export function createAdminClient() {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const missing = [
    !url ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
    !serviceRoleKey ? 'SUPABASE_SERVICE_ROLE_KEY' : null,
  ].filter((name): name is string => Boolean(name));
  if (missing.length) {
    throw new Error(`Supabase server configuration is incomplete. Missing environment variables: ${missing.join(', ')}.`);
  }
  if (!url || !serviceRoleKey) throw new Error('Supabase server configuration is incomplete.');

  cached = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  return cached;
}
