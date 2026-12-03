import type { Metadata } from 'next';
import { BarChart3, Eye, MousePointerClick, ShoppingBag, TrendingUp } from 'lucide-react';
import { StoreModuleShell } from '@/components/admin/store/store-module-shell';

export const metadata: Metadata = { title: 'Store Analytics', robots: { index: false, follow: false } };

const FUNNEL = [
  { label: 'Product views', value: '—', icon: Eye, tone: 'text-neon-cyan' },
  { label: 'Checkout starts', value: '—', icon: MousePointerClick, tone: 'text-neon-purple' },
  { label: 'Verified orders', value: '—', icon: ShoppingBag, tone: 'text-neon-gold' },
  { label: 'Conversion rate', value: '—', icon: TrendingUp, tone: 'text-emerald-300' },
];

export default function StoreAnalyticsPage() {
  return <StoreModuleShell eyebrow="Digital store" title="Commerce analytics" description="A focused funnel for product views, checkout starts, verified orders and delivery events."><div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{FUNNEL.map(({ label, value, icon: Icon, tone }) => <div key={label} className="rounded-2xl glass p-5"><Icon size={17} className={tone} /><p className={`mt-4 font-display text-2xl font-black ${tone}`}>{value}</p><p className="mt-1 text-xs uppercase tracking-wider text-slate-500">{label}</p></div>)}</div><div className="mt-6 rounded-2xl glass p-6"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-purple/10 text-neon-purple"><BarChart3 size={18} /></span><div><h2 className="font-semibold text-white">No commerce events yet</h2><p className="mt-1 text-xs text-slate-500">The tracking surface is ready. Event persistence will be added with the commerce schema.</p></div></div><div className="mt-7 grid h-36 place-items-center rounded-xl border border-dashed border-white/10 bg-black/10"><p className="text-xs uppercase tracking-[0.18em] text-slate-700">Funnel chart preview</p></div></div></StoreModuleShell>;
}
