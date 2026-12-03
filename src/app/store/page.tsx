import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, getPublicAssetUrl, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { ProductCard } from '@/components/store/product-card';
import { ProductGrid } from '@/components/store/product-grid';
import { StoreHeader } from '@/components/store/store-header';

export const metadata: Metadata = {
  title: 'Digital Store',
  description: 'Focused digital tools, prompt systems and creator resources from NexZen Studio.',
};

export const dynamic = 'force-dynamic';

const CATEGORIES = ['All products', 'Creator systems', 'AI workflows', 'Visual assets', 'Content strategy'];

export default async function StorePage() {
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let liveProducts;
  try {
    liveProducts = await getPublishedStoreProducts();
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    liveProducts = null;
  }
  const products = liveProducts === null ? MOCK_PRODUCTS : liveProducts.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path)));
  const featuredProduct = products.find((product) => product.featured) ?? products[0];
  const supportingProducts = featuredProduct ? products.filter((product) => product.id !== featuredProduct.id) : [];
  const usingPreviewCatalog = liveProducts === null;


  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[42rem] bg-[radial-gradient(ellipse_70%_55%_at_65%_0%,rgba(79,142,247,0.13),transparent_70%),radial-gradient(ellipse_55%_45%_at_10%_15%,rgba(155,109,255,0.12),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <StoreHeader />

        <div id="featured" className="scroll-mt-28 pt-16 sm:pt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-neon-purple"><Sparkles size={13} /> The library</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Choose your next unlock</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">No bloated bundles or mystery files. Every product tells you exactly what it is, what arrives and where it fits.</p>
            </div>
            <Link href="/s/creator-launch-library" className="inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan transition hover:text-white">View a curated collection <ArrowRight size={15} /></Link>
          </div>

          <div className="mt-7 flex gap-2 overflow-x-auto pb-2">
            {CATEGORIES.map((category, index) => (
              <span key={category} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-medium ${index === 0 ? 'border-neon-purple/40 bg-neon-purple/15 text-neon-purple' : 'border-white/10 bg-white/[0.03] text-slate-400'}`}>
                {category}
              </span>
            ))}
          </div>

          <div className="mt-7">
            {featuredProduct ? <ProductCard product={featuredProduct} featured /> : <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-sm text-slate-500">No published products are available yet.</div>}
          </div>
        </div>

        <section className="pt-16 sm:pt-20">
          <div className="mb-7 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon-cyan">More signal</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Build your own toolkit</h2>
            </div>
            <span className="hidden text-xs text-slate-600 sm:block">{products.length} {usingPreviewCatalog ? 'preview products' : 'published products'}</span>
          </div>
          <ProductGrid products={supportingProducts} />
        </section>

        <section className="grid gap-4 py-16 sm:grid-cols-3 sm:py-20">
          {[
            { icon: Compass, title: 'Clear by design', body: 'Every product has a focused outcome and a transparent delivery map.' },
            { icon: ShieldCheck, title: 'Access with intent', body: 'Your future library is designed around verified access, not exposed file links.' },
            { icon: CheckCircle2, title: 'Built to use', body: 'Practical guides, templates and systems that meet you inside the work.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-neon-purple/10 text-neon-purple"><Icon size={18} /></span>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
            </div>
          ))}
        </section>

        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.05] to-transparent p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-sm font-semibold text-white">Looking for more than one layer?</p>
            <p className="mt-1 text-sm text-slate-500">Open the multi-product launch page and choose each product independently.</p>
          </div>
          <Link href="/s/creator-launch-library" className="tap-target inline-flex items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold text-white transition hover:border-neon-cyan/50 hover:bg-white/10">Open collection <ArrowRight size={15} /></Link>
        </div>
      </div>
    </section>
  );
}
