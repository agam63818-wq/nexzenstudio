import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, BarChart3, Blocks, CircleDollarSign, LayoutTemplate, Package, Plus, ShoppingBag, Sparkles, TicketPercent } from 'lucide-react';
import { MOCK_PRODUCTS, formatINR } from '@/lib/store/mock-data';

export const metadata: Metadata = { title: 'Digital Store', robots: { index: false, follow: false } };

const METRICS = [
  { label: 'Published products', value: '2', note: 'of 4 previews', icon: Package, tone: 'text-neon-purple' },
  { label: 'Sales pages', value: '1', note: 'draft-ready', icon: LayoutTemplate, tone: 'text-neon-cyan' },
  { label: 'Test revenue', value: '₹0', note: 'payments not connected', icon: CircleDollarSign, tone: 'text-neon-gold' },
  { label: 'Conversion signal', value: '—', note: 'analytics phase', icon: BarChart3, tone: 'text-neon-magenta' },
];

export default function StoreAdminOverview() {
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><ShoppingBag size={14} /> Digital commerce</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Store command center</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Shape products, no-code sales pages and protected delivery experiences from one focused workspace. When the reconciled commerce schema is connected, these actions write through server-side validation.</p></div>
        <Link href="/admin/store/products/new" className="tap-target inline-flex items-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New product</Link>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-neon-purple/25 bg-neon-purple/10 p-4 text-sm text-slate-300"><Sparkles size={17} className="mt-0.5 shrink-0 text-neon-purple" /><div><p className="font-semibold text-white">Migration-gated commerce workspace</p><p className="mt-1 text-xs leading-relaxed text-slate-400">The product, page, asset and checkout actions are server-controlled. This workspace falls back to previews only while the unresolved remote migration history blocks safe production schema application.</p></div></div>

      <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">{METRICS.map(({ label, value, note, icon: Icon, tone }) => <div key={label} className="rounded-2xl glass p-5"><Icon size={17} className={tone} /><p className={`mt-4 font-display text-2xl font-black ${tone}`}>{value}</p><p className="mt-1 text-xs font-semibold text-white">{label}</p><p className="mt-1 text-[10px] text-slate-600">{note}</p></div>)}</div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
        { href: '/admin/store/products', title: 'Product manager', body: 'Create products, set pricing and arrange delivery items.', icon: Package },
        { href: '/admin/store/pages', title: 'Landing page builder', body: 'Compose structured multi-product sales pages.', icon: Blocks },
        { href: '/admin/store/templates', title: 'Templates', body: 'Start with a proven creator-first layout.', icon: LayoutTemplate },
        { href: '/admin/store/coupons', title: 'Coupons', body: 'Prepare discounts for a later payment phase.', icon: TicketPercent },
      ].map(({ href, title, body, icon: Icon }) => <Link key={href} href={href} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.05]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-neon-purple"><Icon size={18} /></span><div className="mt-4 flex items-center justify-between gap-3"><h2 className="font-semibold text-white">{title}</h2><ArrowUpRight size={15} className="text-slate-600 transition group-hover:text-white" /></div><p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p></Link>)}</div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl glass p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Preview catalog</p><h2 className="mt-1 font-display text-lg font-bold text-white">Your product signal</h2></div><Link href="/admin/store/products" className="text-xs font-semibold text-neon-cyan">Open manager</Link></div><div className="mt-5 space-y-3">{MOCK_PRODUCTS.slice(0, 3).map((product, index) => <div key={product.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 font-mono text-xs text-neon-purple">0{index + 1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{product.title}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">{product.category} · {product.deliveryLabel}</p></div><span className="font-display text-sm font-bold text-slate-300">{formatINR(product.pricePaise)}</span></div>)}</div></div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/10 to-transparent p-5 sm:p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">Suggested flow</p><h2 className="mt-2 font-display text-lg font-bold text-white">From idea to published offer</h2><ol className="mt-5 space-y-4">{['Draft a product and define its delivery map', 'Compose a sales page with independent product CTAs', 'Preview desktop and mobile before publishing', 'Use verified checkout and private delivery after staging validation'].map((step, index) => <li key={step} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/15 font-mono text-[10px] text-neon-cyan">{index + 1}</span><p className="text-sm leading-relaxed text-slate-400">{step}</p></li>)}</ol></div>
      </div>
    </section>
  );
}
