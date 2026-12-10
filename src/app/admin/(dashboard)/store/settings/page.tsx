import type { Metadata } from 'next';
import { CheckCircle2, CreditCard, Globe2, Mail, ShieldCheck, XCircle } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';
import { requireStoreAdmin } from '@/lib/store/admin';
import { StoreSettingsForm } from '@/components/admin/store/store-settings-form';
import { getRazorpayMode, isRazorpayConfigValid } from '@/lib/store/razorpay';
import { OFFICIAL_SUPPORT_EMAIL, PROPOSED_REFUND_POLICY_TEXT } from '@/lib/public-policy-copy';
import { PRIVATE_BUCKET } from '@/lib/store/asset-policy';

import { StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreEnabled } from '@/lib/store/feature';
export const metadata: Metadata = { title: 'Store Settings', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const DEFAULT_SETTINGS = { store_name: 'NexZen Studio', support_email: OFFICIAL_SUPPORT_EMAIL, canonical_url: '', refund_policy: PROPOSED_REFUND_POLICY_TEXT, checkout_note: '' };

async function getSettings() {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const { data, error } = await admin.from('store_settings').select('store_name,support_email,canonical_url,refund_policy,checkout_note').eq('singleton', true).maybeSingle();
    if (error) throw error;
    if (!data) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...data,
      support_email: typeof data.support_email === 'string' && data.support_email.trim() ? data.support_email.trim().toLowerCase() : DEFAULT_SETTINGS.support_email,
      refund_policy: typeof data.refund_policy === 'string' && data.refund_policy.trim() ? data.refund_policy : DEFAULT_SETTINGS.refund_policy,
    };
  } catch (error) {
    console.warn('Store settings are not available:', error);
    return null;
  }
}

function Status({ enabled, label }: { enabled: boolean; label: string }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/10 px-4 py-3"><span className="text-xs text-slate-400">{label}</span><span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider ${enabled ? 'text-emerald-300' : 'text-amber-200'}`}>{enabled ? <CheckCircle2 size={13} /> : <XCircle size={13} />}{enabled ? 'Ready' : 'Not configured'}</span></div>;
}

export default async function StoreSettingsPage() {
  if (!isStoreEnabled()) return <StoreDisabledState />;
  const settings = await getSettings();
  const razorpayMode = (() => {
    try {
      return getRazorpayMode();
    } catch {
      return null;
    }
  })();
  const razorpayReady = isRazorpayConfigValid();
  const webhookReady = Boolean(razorpayReady && process.env.RAZORPAY_WEBHOOK_SECRET);
  const guestEmailReady = Boolean(process.env.RESEND_API_KEY && process.env.STORE_EMAIL_FROM && process.env.STORE_GUEST_CLAIM_PEPPER);
  const privateBucketReady = (process.env.STORE_PRIVATE_BUCKET ?? PRIVATE_BUCKET) === PRIVATE_BUCKET;
  return <StoreModuleShell eyebrow="Digital store" title="Store settings" description="Configure public store messaging and inspect non-secret staging readiness. Provider credentials themselves are never displayed or edited here."><div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">{settings ? <StoreSettingsForm initial={settings} /> : <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Settings migration is pending:</span> apply the prepared 0016 operations migration in staging before saving store identity or policies.</div>}<div className="rounded-2xl glass p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Staging readiness</p><p className="mt-2 text-xs leading-relaxed text-slate-500">These checks expose only boolean readiness, never key values.</p><div className="mt-5 space-y-2"><Status enabled={razorpayReady} label={`Razorpay ${razorpayMode ? `${razorpayMode[0].toUpperCase()}${razorpayMode.slice(1)}` : 'mode'} configuration`} /><Status enabled={webhookReady} label="Signed webhook secret" /><Status enabled={guestEmailReady} label="Guest claim email path" /><Status enabled={privateBucketReady} label="Private delivery bucket" /></div><div className="mt-6 flex items-start gap-3 rounded-xl border border-neon-gold/15 bg-neon-gold/5 p-4"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-neon-gold" /><p className="text-xs leading-relaxed text-slate-500">Test Mode is isolated to payment-only verification with an <code className="text-slate-300">rzp_test_</code> key. Customer checkout and webhooks require validated <code className="text-slate-300">RAZORPAY_MODE=live</code>, an <code className="text-slate-300">rzp_live_</code> key, Vercel Production and HTTPS. The proposed refund copy remains pending merchant/account-holder and legal review.</p></div></div></div><div className="mt-6 grid gap-4 md:grid-cols-3"><div className="rounded-2xl glass p-5"><Globe2 size={17} className="text-neon-purple" /><h2 className="mt-4 text-sm font-semibold text-white">Public identity</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Name, canonical URL and buyer-facing policy copy are stored separately from the existing CMS.</p></div><div className="rounded-2xl glass p-5"><CreditCard size={17} className="text-neon-cyan" /><h2 className="mt-4 text-sm font-semibold text-white">Payment policy</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Checkout remains INR-only and provider-backed. Amounts are never accepted from client input.</p></div><div className="rounded-2xl glass p-5"><Mail size={17} className="text-neon-gold" /><h2 className="mt-4 text-sm font-semibold text-white">Buyer access</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Authenticated accounts and one-time guest claim sessions share the same entitlement checks.</p></div></div></StoreModuleShell>;
}
