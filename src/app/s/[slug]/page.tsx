import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, Layers3 } from 'lucide-react';
import Link from 'next/link';
import { SalesPageSection } from '@/components/store/sales-page-section';
import { StoreEventTracker } from '@/components/store/store-event-tracker';
import { getPublishedStoreProducts, getPublicAssetUrl, isStorePreviewFallbackAllowed, storeProductToMockProduct } from '@/lib/store/commerce';
import { selectSalesPageProducts } from '@/lib/store/rules';
import { getPublishedSalesPage } from '@/lib/store/sales';
import { MOCK_PRODUCTS, getMockSalesPage } from '@/lib/store/mock-data';
import { StoreDisabledState } from '@/components/store/store-status-state';
import { isPublicStoreEnabled, isStoreEnabled } from '@/lib/store/feature';
import { absoluteSiteUrl } from '@/lib/public-metadata';

interface Params {
  params: Promise<{ slug: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return { title: 'Digital Store unavailable', robots: { index: false, follow: false } };
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let livePage;
  try {
    livePage = await getPublishedSalesPage(slug);
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    livePage = undefined;
  }
  const page = livePage === undefined && allowPreviewFallback ? getMockSalesPage(slug) : livePage;
  if (!page) return { title: 'Sales page not found', robots: { index: false, follow: false } };

  return {
    title: page.title,
    description: page.description,
    // Collection/sales pages are not part of the public navigation or sitemap.
    robots: { index: false, follow: true },
    alternates: { canonical: `/s/${page.slug}` },
    openGraph: {
      title: `${page.title} | NexZen Studio`,
      description: page.description,
      url: absoluteSiteUrl(`/s/${page.slug}`),
      type: 'website',
      images: [{ url: absoluteSiteUrl('/opengraph-image'), width: 1200, height: 630, alt: page.title }],
    },
    twitter: { card: 'summary_large_image', title: `${page.title} | NexZen Studio`, description: page.description, images: [absoluteSiteUrl('/opengraph-image')] },
  };
}

export default async function SalesPage({ params }: Params) {
  const { slug } = await params;
  if (!isPublicStoreEnabled()) return <StoreDisabledState />;
  const purchaseEnabled = isStoreEnabled();
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let livePage;
  try {
    livePage = await getPublishedSalesPage(slug);
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    livePage = undefined;
  }
  const page = livePage === undefined && allowPreviewFallback ? getMockSalesPage(slug) : livePage;
  if (!page) notFound();

  let liveProducts;
  try {
    liveProducts = await getPublishedStoreProducts();
  } catch (error) {
    if (!allowPreviewFallback) throw error;
    liveProducts = null;
  }
  const linkedSlugs = [...new Set(page.blocks.flatMap((block) => block.type === 'product_grid' ? block.productSlugs : []))];
  const products = selectSalesPageProducts(
    liveProducts === null ? MOCK_PRODUCTS : liveProducts.map((product) => storeProductToMockProduct(product, undefined, getPublicAssetUrl(product.cover_path))),
    linkedSlugs,
  );
  const usingPreview = livePage === undefined || liveProducts === null;

  return (
    <section className="relative overflow-hidden bg-space-950">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(155,109,255,0.15),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        {!usingPreview && <StoreEventTracker eventType="sales_page_view" pageSlug={page.slug} />}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link href="/store" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back to store</Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500"><Layers3 size={12} className="text-neon-purple" /> Curated sales page <ExternalLink size={12} /></div>
        </div>

        <div className="space-y-16 sm:space-y-20">
          {page.blocks.map((block) => <SalesPageSection key={block.id} block={block} products={products} salesPageSlug={page.slug} purchaseEnabled={purchaseEnabled} />)}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-600">
          <span>NexZen Studio · Digital products for creators</span>
          <span>{usingPreview ? 'Preview catalog fallback' : purchaseEnabled ? 'Published sales page · Verified checkout' : 'Published catalog · Purchases coming soon'}</span>
        </div>
      </div>
    </section>
  );
}
