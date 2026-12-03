import type { Metadata } from 'next';
import { Package, Sparkles } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { ProductManagerPreview } from '@/components/admin/store/product-manager-preview';

export const metadata: Metadata = { title: 'Store Products', robots: { index: false, follow: false } };

export default function StoreProductsPage() {
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Digital store</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Products</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Manage product identity, pricing, delivery items and publishing state from one workspace.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500"><Sparkles size={12} className="text-neon-purple" /> Mock catalog</span></div>
      <ProductManagerPreview products={MOCK_PRODUCTS} />
    </section>
  );
}
