import Link from 'next/link';
import { BadgeCheck, FileText, ShieldCheck } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, getPublicAssetUrl, getStoreDataDiagnostic, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { StoreCatalogBrowser } from '@/components/store/store-catalog-browser';
import { StoreHeader } from '@/components/store/store-header';
import { StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { publicPageMetadata, absoluteSiteUrl } from '@/lib/public-metadata';
import { filterProductsWithValidDelivery } from '@/lib/store/public-catalog';

export function generateMetadata() {
  const pageMetadata = publicPageMetadata({
    title: 'Digital Store',
    description: 'Browse practical digital guides and downloadable learning resources from NexZen Studio. Prices in INR, secure Razorpay checkout and instant digital delivery.',
    path: '/store',
  });
  return isPublicStoreEnabled() ? pageMetadata : { ...pageMetadata, robots: { index: false, follow: false } };
}

export const dynamic = 'force-dynamic';

export default async function StorePage({ searchParams }: { searchParams?: Promise<{ category?: string | string[] }> }) {
  const rawCategory = (await searchParams)?.category;
  const initialCategory = Array.isArray(rawCategory) ? rawCategory[0] : rawCategory;
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let liveProducts;
  try {
    // Only products with a valid buyer-only delivery are shown as purchasable.
    liveProducts = await filterProductsWithValidDelivery(await getPublishedStoreProducts());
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
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-300">
          <ol className="flex items-center gap-2">
            <li><Link href="/" className="hover:text-white">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-white">Store</li>
          </ol>
        </nav>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: absoluteSiteUrl('/') }, { '@type': 'ListItem', position: 2, name: 'Store', item: absoluteSiteUrl('/store') }] }).replace(/</g, '\\u003c') }} />
        <StoreHeader purchasesEnabled={isStoreEnabled()} />

        <StoreCatalogBrowser products={products} usingPreviewCatalog={usingPreviewCatalog} initialCategory={initialCategory} />

        <section aria-label="How the store works" className="grid gap-4 py-16 sm:grid-cols-3 sm:py-20">
          {[
            { icon: FileText, title: 'Clear product details', body: 'Each product page lists what is included, the file format and the requirements.' },
            { icon: ShieldCheck, title: 'Private access', body: 'Purchased files are opened from My Library through private, short-lived links.' },
            { icon: BadgeCheck, title: 'Policies up front', body: 'Read the Refund and Delivery policies before you buy, or contact support with questions.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-neon-purple/10 text-neon-purple"><Icon size={18} /></span>
              <h2 className="mt-4 font-semibold text-white">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{body}</p>
            </div>
          ))}
        </section>
      </div>
    </section>
  );
}
