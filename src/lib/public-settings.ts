import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';
import { SITE_URL } from '@/lib/utils';

export { OFFICIAL_SUPPORT_EMAIL } from '@/lib/public-policy-copy';

export type PublicSiteSettings = {
  storeName: string;
  supportEmail: string | null;
  canonicalUrl: string;
};

const DEFAULT_SETTINGS: PublicSiteSettings = {
  storeName: 'NexZen Studio',
  supportEmail: OFFICIAL_SUPPORT_EMAIL,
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
 * Valid values stored in the public Store settings record are preferred. The
 * supplied support default is used when the record is missing or blank;
 * example environment values are never treated as verified customer-contact
 * details.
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
      supportEmail: validEmail(data?.support_email) ?? DEFAULT_SETTINGS.supportEmail,
      canonicalUrl: validUrl(data?.canonical_url) ?? DEFAULT_SETTINGS.canonicalUrl,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
