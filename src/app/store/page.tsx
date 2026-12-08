import type { Metadata } from 'next';
import { BadgeCheck, FileText, ShieldCheck, Zap } from 'lucide-react';
import { MOCK_PRODUCTS } from '@/lib/store/mock-data';
import { getPublishedStoreProducts, getPublicAssetUrl, getStoreDataDiagnostic, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { StoreCatalogBrowser } from '@/components/store/store-catalog-browser';
import { StoreHeader } from '@/components/store/store-header';
import { StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { publicPageMetadata } from '@/lib/public-metadata';
import { filterProductsWithValidDelivery } from '@/lib/store/public-catalog';
import { PageHero } from '@/components/ui/page-hero';
import { Container } from '@/components/ui/container';
import { Reveal } from '@/components/ui/reveal';

export function generateMetadata(): Metadata {
  const pageMetadata = publicPageMetadata({
    title: 'Digital Store',
    description: 'Browse practical digital guides and downloadable learning resources from NexZen Studio. Prices in INR, secure Razorpay checkout and instant digital delivery.',
    path: '/store',
  });
  return isPublicStoreEnabled() ? pageMetadata : { ...pageMetadata, robots: { index: false, follow: false } };
}

export const dynamic = 'force-dynamic';

const GUARANTEES = [
  { Icon: FileText, title: 'What is inside, up front', body: 'Format, contents and requirements are listed before checkout.' },
  { Icon: Zap, title: 'Delivered on verification', body: 'Files unlock in My Library the moment payment is verified.' },
  { Icon: ShieldCheck, title: 'Razorpay handles payment', body: 'Card and UPI details never touch NexZen Studio servers.' },
  { Icon: BadgeCheck, title: 'Policies are published', body: 'Refund and delivery terms are linked from every product page.' },
] as const;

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
    <>
      <PageHero
        badge="Digital store"
        title="Guides you can actually finish."
        highlight="actually finish."
        description="Small catalog, serious documentation. Every product page lists what is included, the file format, the requirements and the price in INR before you pay."
        breadcrumb={[{ label: 'Home', href: '/' }, { label: 'Store' }]}
      />

      <Container className="py-10 sm:py-14">
        <div className="sr-only"><StoreHeader purchasesEnabled={isStoreEnabled()} /></div>
        <StoreCatalogBrowser products={products} usingPreviewCatalog={usingPreviewCatalog} initialCategory={initialCategory} />
      </Container>

      <div className="border-t border-line bg-surface/50">
        <Container className="py-14 sm:py-16">
          <Reveal>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GUARANTEES.map(({ Icon, title, body }) => (
                <li key={title} className="flex gap-3.5">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.04] text-violet-200" aria-hidden="true"><Icon size={16} /></span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-fg">{title}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </div>
    </>
  );
}
