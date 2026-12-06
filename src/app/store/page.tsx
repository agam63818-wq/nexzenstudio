import { CheckCircle2, Compass, ShieldCheck } from 'lucide-react';
import { getPublishedStoreProducts, getPublicAssetUrl, getStoreDataDiagnostic, storeProductToMockProduct } from '@/lib/store/commerce';
import { StoreCatalogBrowser } from '@/components/store/store-catalog-browser';
import { StoreHeader } from '@/components/store/store-header';
import { StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { isTestPaymentEnabled } from '@/lib/store/test-payment';
import { publicPageMetadata } from '@/lib/public-metadata';

export function generateMetadata() {
  const pageMetadata = publicPageMetadata({
    title: 'Digital Store',
    description: 'Browse published NexZen Studio digital products with clear scope, INR pricing and delivery details.',
    path: '/store',
  });
  return isPublicStoreEnabled() ? pageMetadata : { ...pageMetadata, robots: { index: false, follow: false } };
}

export const dynamic = 'force-dynamic';

export default async function StorePage() {
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;

  let products;
  try {
    const rows = await getPublishedStoreProducts();
    products = rows.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path)));
  } catch (error) {
    return <StoreDiagnosticState description={getStoreDataDiagnostic(error)} />;
  }

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[42rem] bg-[radial-gradient(ellipse_70%_55%_at_65%_0%,rgba(79,142,247,0.13),transparent_70%),radial-gradient(ellipse_55%_45%_at_10%_15%,rgba(155,109,255,0.12),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <StoreHeader purchasesEnabled={isStoreEnabled()} testCheckoutEnabled={isTestPaymentEnabled()} />

        <StoreCatalogBrowser products={products} />

        <section className="grid gap-4 py-16 sm:grid-cols-3 sm:py-20">
          {[
            { icon: Compass, title: 'Focused catalog', body: 'A product appears here only when its catalog status is published.' },
            { icon: ShieldCheck, title: 'Clear access state', body: 'Product pages distinguish browsing, Test verification and protected delivery.' },
            { icon: CheckCircle2, title: 'Useful detail', body: 'Read the description, contents, format and current delivery record before deciding.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-neon-purple/10 text-neon-purple"><Icon size={18} /></span>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
            </div>
          ))}
        </section>
      </div>
    </section>
  );
}
