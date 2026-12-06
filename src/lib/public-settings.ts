import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { SITE_URL } from '@/lib/utils';

export type PublicSiteSettings = {
  storeName: string;
  supportEmail: string | null;
  canonicalUrl: string;
};

const DEFAULT_SETTINGS: PublicSiteSettings = {
  storeName: 'NexZen Studio',
  supportEmail: null,
  canonicalUrl: SITE_URL,
};

function validEmail(value: unknown) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? value.trim().toLowerCase()
    : null;
}

function validUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) ? url.toString().replace(/\/$/, '') : null;
  } catch {
    return null;
  }
}

/**
 * Only a value explicitly stored in the public settings row is exposed as a
 * support address. Blank and invalid values remain null so the site never
 * turns an example or an unverified mailbox into a customer promise.
 */
export async function getPublicSiteSettings(): Promise<PublicSiteSettings> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('store_settings')
      .select('store_name,support_email,canonical_url')
      .eq('singleton', true)
      .maybeSingle();
    if (error) throw error;
    return {
      storeName: typeof data?.store_name === 'string' && data.store_name.trim() ? data.store_name.trim() : DEFAULT_SETTINGS.storeName,
      supportEmail: validEmail(data?.support_email),
      canonicalUrl: validUrl(data?.canonical_url) ?? DEFAULT_SETTINGS.canonicalUrl,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
