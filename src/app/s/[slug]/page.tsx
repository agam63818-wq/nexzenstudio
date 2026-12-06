import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, Layers3 } from 'lucide-react';
import Link from 'next/link';
import { SalesPageSection } from '@/components/store/sales-page-section';
import { StoreEventTracker } from '@/components/store/store-event-tracker';
import { getPublishedStoreProducts, getPublicAssetUrl, storeProductToMockProduct } from '@/lib/store/commerce';
import { selectSalesPageProducts } from '@/lib/store/rules';
import { getPublishedSalesPage } from '@/lib/store/sales';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { absoluteSiteUrl, publicPageMetadata } from '@/lib/public-metadata';

interface Params {
  params: Promise<{ slug: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return { title: 'Digital Store unavailable', robots: { index: false, follow: false } };
  const page = await getPublishedSalesPage(slug).catch(() => null);
  if (!page) return { title: 'Collection not found', robots: { index: false, follow: false } };
  const baseMetadata = publicPageMetadata({ title: page.title, description: page.description, path: `/s/${page.slug}` });
  return {
    ...baseMetadata,
    openGraph: {
      ...baseMetadata.openGraph,
      images: [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: page.title }],
    },
  };
}

export default async function SalesPage({ params }: Params) {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;
  const page = await getPublishedSalesPage(slug).catch(() => null);
  if (!page) notFound();

  const liveProducts = await getPublishedStoreProducts().catch(() => []);
  const linkedSlugs = [...new Set(page.blocks.flatMap((block) => block.type === 'product_grid' ? block.productSlugs : []))];
  const products = selectSalesPageProducts(
    liveProducts.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path))),
    linkedSlugs,
  );

  return (
    <section className="relative overflow-hidden bg-space-950">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(155,109,255,0.15),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <StoreEventTracker eventType="sales_page_view" pageSlug={page.slug} />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link href="/store" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to store</Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500"><Layers3 size={12} className="text-neon-purple" /> Published collection <ExternalLink size={12} /></div>
        </div>

        <div className="space-y-16 sm:space-y-20">
          {page.blocks.map((block) => <SalesPageSection key={block.id} block={block} products={products} salesPageSlug={page.slug} purchaseEnabled={isStoreEnabled()} />)}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-600">
          <span>NexZen Studio · Published digital products</span>
          <span>{isStoreEnabled() ? 'Verified checkout' : 'Published catalog · Purchases coming soon'}</span>
        </div>
      </div>
    </section>
  );
}
