import type { Metadata } from 'next';
import { Package, Sparkles } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { ProductManagerPreview } from '@/components/admin/store/product-manager-preview';
import { StoreActionNotice } from '@/components/admin/store/store-action-notice';
import { LiveProductManager, type LiveProductRow } from '@/components/admin/store/live-product-manager';
import { requireStoreAdmin } from '@/lib/store/admin';

export const metadata: Metadata = { title: 'Store Products', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

async function getLiveProducts(): Promise<LiveProductRow[] | null> {
  try {
    const { adminClient } = await requireStoreAdmin();
    const { data, error } = await adminClient.from('store_products').select('id,slug,title,category,product_kind,price_paise,delivery_label,status').order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as LiveProductRow[];
  } catch (error) {
    console.warn('Store catalog is not available for the admin product list:', error);
    return null;
  }
}

export default async function StoreProductsPage({ searchParams }: { searchParams: Promise<{ error?: string; status?: string }> }) {
  const [{ error, status }, liveProducts] = await Promise.all([searchParams, getLiveProducts()]);
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-purple"><Package size={14} /> Digital store</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Products</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Manage product identity, pricing, delivery items and publishing state from one workspace.</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider ${liveProducts ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}><Sparkles size={12} /> {liveProducts ? 'Connected catalog' : 'Preview fallback'}</span></div>
      <StoreActionNotice error={error} status={status} />
      {liveProducts ? <LiveProductManager products={liveProducts} /> : <ProductManagerPreview products={MOCK_PRODUCTS} />}
    </section>
  );
}
