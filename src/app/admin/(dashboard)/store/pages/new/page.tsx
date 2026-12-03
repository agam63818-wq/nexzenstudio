import type { Metadata } from 'next';
import { ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { LandingPageBuilderPreview } from '@/components/admin/store/landing-page-builder-preview';
import { MOCK_PRODUCTS, MOCK_SALES_PAGES } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, storeProductToMockProduct } from '@/lib/store/commerce';

export const metadata: Metadata = { title: 'New Store Landing Page', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function NewStorePageBuilder() {
  const liveProducts = await getPublishedStoreProducts().catch(() => null);
  const products = liveProducts === null ? MOCK_PRODUCTS : liveProducts.map((product) => storeProductToMockProduct(product));
  return (
    <section className="pb-16">
      <Link href="/admin/store/pages" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to landing pages</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-neon-cyan"><LayoutTemplate size={14} /> No-code builder</p><h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">New landing page</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Compose a structured sales page, link published products and save a real draft without writing markup.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/20 bg-neon-cyan/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neon-cyan"><Sparkles size={12} /> Database-ready builder</span></div>
      <LandingPageBuilderPreview initialBlocks={MOCK_SALES_PAGES[0].blocks.slice(0, 4)} products={products} initialMeta={{ slug: '', title: 'New sales page', description: 'A focused collection for better work.' }} />
    </section>
  );
}
