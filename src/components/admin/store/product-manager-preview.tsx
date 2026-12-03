'use client';

import Link from 'next/link';
import { Filter, Package, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MockProduct } from '@/lib/store/mock-data';
import { formatINR } from '@/lib/store/mock-data';

const STATUS_BY_SLUG: Record<string, 'published' | 'draft' | 'archived'> = {
  'creator-command-center': 'published',
  'prompt-architecture-pack': 'published',
  'neon-launch-assets': 'draft',
  'short-form-story-engine': 'archived',
};

const ACCENT_DOTS: Record<MockProduct['accent'], string> = {
  violet: 'bg-neon-purple shadow-[0_0_12px_rgba(155,109,255,0.8)]',
  cyan: 'bg-neon-cyan shadow-[0_0_12px_rgba(0,229,255,0.8)]',
  pink: 'bg-neon-magenta shadow-[0_0_12px_rgba(224,64,251,0.8)]',
  gold: 'bg-neon-gold shadow-[0_0_12px_rgba(255,215,64,0.8)]',
};

export function ProductManagerPreview({ products }: { products: MockProduct[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'published' | 'draft' | 'archived'>('all');

  const visibleProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return products.filter((product) => {
      const status = STATUS_BY_SLUG[product.slug] ?? 'draft';
      const matchesFilter = filter === 'all' || filter === status;
      const matchesQuery = !normalized || `${product.title} ${product.category}`.toLowerCase().includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [filter, products, query]);

  return (
    <div className="mt-6 overflow-hidden rounded-2xl glass">
      <div className="flex flex-col gap-3 border-b border-white/10 p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products…" aria-label="Search products" className="w-full rounded-lg border border-white/10 bg-black/25 py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-neon-purple/50" />
        </div>
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <Filter size={14} className="shrink-0 text-slate-600" />
          {(['all', 'published', 'draft', 'archived'] as const).map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs capitalize transition ${filter === item ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-white'}`}>{item}</button>)}
        </div>
        <Link href="/admin/store/products/new" className="tap-target inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-neon-gradient px-4 text-sm font-semibold text-white transition hover:opacity-90"><Plus size={15} /> New product</Link>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead><tr className="border-b border-white/10 bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Product</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Delivery</th><th className="px-5 py-3 text-right">Action</th></tr></thead>
          <tbody>
            {visibleProducts.map((product) => {
              const status = STATUS_BY_SLUG[product.slug] ?? 'draft';
              return <tr key={product.id} className="border-b border-white/5 transition hover:bg-white/[0.03]"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className={`h-2.5 w-2.5 rounded-full ${ACCENT_DOTS[product.accent]}`} /><div><p className="font-medium text-white">{product.title}</p><p className="mt-0.5 text-xs text-slate-600">{product.category}</p></div></div></td><td className="px-5 py-4"><StatusPill status={status} /></td><td className="px-5 py-4 font-display font-semibold text-slate-200">{formatINR(product.pricePaise)}</td><td className="px-5 py-4 text-xs text-slate-500">{product.deliveryLabel}</td><td className="px-5 py-4 text-right"><Link href={`/admin/store/products/${product.slug}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"><Pencil size={13} /> Edit preview</Link></td></tr>;
            })}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-white/5 md:hidden">
        {visibleProducts.map((product) => {
          const status = STATUS_BY_SLUG[product.slug] ?? 'draft';
          return <div key={product.id} className="p-4"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ACCENT_DOTS[product.accent]}`} /><div className="min-w-0"><p className="truncate font-medium text-white">{product.title}</p><p className="mt-1 text-xs text-slate-500">{formatINR(product.pricePaise)} · {product.deliveryLabel}</p></div></div><StatusPill status={status} /></div><Link href={`/admin/store/products/${product.slug}`} className="tap-target mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 text-xs text-slate-300"><Pencil size={13} /> Edit preview</Link></div>;
        })}
      </div>

      {visibleProducts.length === 0 && <div className="p-12 text-center"><Package size={26} className="mx-auto text-slate-700" /><p className="mt-3 text-sm text-slate-400">No products match this view.</p></div>}

      <div className="flex items-start gap-3 border-t border-white/10 bg-neon-purple/[0.06] p-4 text-xs leading-relaxed text-slate-400"><Sparkles size={15} className="mt-0.5 shrink-0 text-neon-purple" /><p>Preview catalog only. Use this view to inspect mock products; create, upload and publish actions are enabled after the staging store migration is applied.</p></div>
    </div>
  );
}

function StatusPill({ status }: { status: 'published' | 'draft' | 'archived' }) {
  const styles = status === 'published' ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20' : status === 'draft' ? 'bg-amber-400/10 text-amber-200 ring-amber-400/20' : 'bg-slate-400/10 text-slate-400 ring-slate-400/20';
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ring-1 ${styles}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{status}</span>;
}
