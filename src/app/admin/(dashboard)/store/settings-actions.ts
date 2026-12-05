'use server';

import { revalidatePath } from 'next/cache';
import { requireStoreAdmin, errorMessage, formString } from '@/lib/store/admin';
import { isValidEmail } from '@/lib/store/security';
import { OFFICIAL_SUPPORT_EMAIL, PROPOSED_REFUND_POLICY_TEXT } from '@/lib/public-policy-copy';

export type SettingsActionResult = { ok: boolean; message: string };

function bounded(value: string, label: string, max: number) {
  if (value.length > max) throw new Error(`${label} is too long.`);
  return value || null;
}

export async function saveStoreSettings(formData: FormData): Promise<SettingsActionResult> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const storeName = formString(formData, 'store_name').trim();
    const supportEmail = formString(formData, 'support_email').trim().toLowerCase() || OFFICIAL_SUPPORT_EMAIL;
    const canonicalUrl = formString(formData, 'canonical_url').trim();
    const refundPolicy = formString(formData, 'refund_policy').trim() || PROPOSED_REFUND_POLICY_TEXT;
    const checkoutNote = formString(formData, 'checkout_note').trim();
    if (!storeName || storeName.length > 120) throw new Error('A store name is required.');
    if (supportEmail && !isValidEmail(supportEmail)) throw new Error('Support email is invalid.');
    if (canonicalUrl) {
      const url = new URL(canonicalUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Canonical URL must use HTTP or HTTPS.');
    }
    const { error } = await admin.from('store_settings').upsert({
      singleton: true,
      store_name: storeName,
      support_email: bounded(supportEmail, 'Support email', 320),
      canonical_url: bounded(canonicalUrl, 'Canonical URL', 500),
      refund_policy: bounded(refundPolicy, 'Refund policy', 5000),
      checkout_note: bounded(checkoutNote, 'Checkout note', 1000),
      updated_by: user.id,
    }, { onConflict: 'singleton' });
    if (error) throw error;
    revalidatePath('/admin/store/settings');
    return { ok: true, message: 'Store settings saved.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function saveStoreTheme(formData: FormData): Promise<SettingsActionResult> {
  try {
    const { user, adminClient: admin } = await requireStoreAdmin();
    const preset = formString(formData, 'preset');
    if (!['aurora-violet', 'signal-cyan', 'solar-gold'].includes(preset)) throw new Error('Choose a supported design preset.');
    const { error } = await admin.from('store_settings').upsert({ singleton: true, theme: { preset }, updated_by: user.id }, { onConflict: 'singleton' });
    if (error) throw error;
    revalidatePath('/admin/store/design');
    revalidatePath('/admin/store/settings');
    return { ok: true, message: 'Design preset saved.' };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
