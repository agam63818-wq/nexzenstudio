import type { Metadata } from 'next';
import { CreditCard, Globe2, Mail, Settings2 } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';

export const metadata: Metadata = { title: 'Store Settings', robots: { index: false, follow: false } };

const SETTINGS = [
  { icon: Globe2, title: 'Store identity', body: 'Store name, canonical domain, support contact and social preview defaults.', status: 'Not configured' },
  { icon: CreditCard, title: 'Payment provider', body: 'Razorpay test-mode keys, webhook secret and currency policy.', status: 'Phase 5' },
  { icon: Mail, title: 'Buyer access', body: 'Authenticated purchase history or an approved secure claim-link flow.', status: 'Decision needed' },
  { icon: Settings2, title: 'Policies', body: 'Refund policy, support details and delivery expectations shown at checkout.', status: 'Phase 8' },
];

export default function StoreSettingsPage() {
  return <StoreModuleShell eyebrow="Digital store" title="Store settings" description="Commerce-specific configuration stays separate from the existing CMS settings until the data model is approved."><div className="mt-6 grid gap-4 md:grid-cols-2">{SETTINGS.map(({ icon: Icon, title, body, status }) => <div key={title} className="rounded-2xl glass p-5"><div className="flex items-start justify-between gap-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-neon-purple"><Icon size={18} /></span><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] uppercase tracking-wider text-slate-600">{status}</span></div><h2 className="mt-5 font-semibold text-white">{title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p></div>)}</div><div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5 text-sm leading-relaxed text-slate-400"><span className="font-semibold text-amber-200">Safety note:</span> Phase 1 does not read or change payment secrets, production settings or Supabase configuration.</div></StoreModuleShell>;
}
