import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, getPublicAssetUrl, getStoreDataDiagnostic, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { StoreCatalogBrowser } from '@/components/store/store-catalog-browser';
import { StoreHeader } from '@/components/store/store-header';
import { StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { publicPageMetadata } from '@/lib/public-metadata';

export function generateMetadata() {
  const pageMetadata = publicPageMetadata({
    title: 'Digital Store',
    description: 'Focused digital tools, prompt systems and creator resources from NexZen Studio.',
    path: '/store',
  });
  return isPublicStoreEnabled() ? pageMetadata : { ...pageMetadata, robots: { index: false, follow: false } };
}

export const dynamic = 'force-dynamic';

export default async function StorePage() {
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let liveProducts;
  try {
    liveProducts = await getPublishedStoreProducts();
  } catch (error) {
    if (allowPreviewFallback) {
      console.warn('[store] Using the explicitly enabled Vercel Preview mock catalog:', getStoreDataDiagnostic(error));
      liveProducts = null;
    } else {
      return <StoreDiagnosticState description={getStoreDataDiagnostic(error)} />;
    }
  }
  const products = liveProducts === null ? MOCK_PRODUCTS : liveProducts.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path)));
  const usingPreviewCatalog = liveProducts === null;

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[42rem] bg-[radial-gradient(ellipse_70%_55%_at_65%_0%,rgba(79,142,247,0.13),transparent_70%),radial-gradient(ellipse_55%_45%_at_10%_15%,rgba(155,109,255,0.12),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <StoreHeader purchasesEnabled={isStoreEnabled()} />

        <StoreCatalogBrowser products={products} usingPreviewCatalog={usingPreviewCatalog} />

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
