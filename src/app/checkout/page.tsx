import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { CheckoutClient } from '@/components/store/checkout-client';
import { CheckoutPreview } from '@/components/store/checkout-preview';
import { getMockProduct, getMockSalesPage } from '@/lib/store/mock-data';
import { getPublishedSalesPage } from '@/lib/store/sales';
import { getPublishedStoreProduct, getStoreDataDiagnostic, isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { PurchasesComingSoonState, StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogEnabled, isStoreEnabled } from '@/lib/store/feature';
import { isAuthorizedTestBuyer } from '@/lib/store/test-access';
import { RAZORPAY_TEST_PRODUCT_SLUG } from '@/lib/store/razorpay';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secure Checkout',
  description: 'Secure Razorpay checkout for NexZen Studio digital products.',
  robots: { index: false, follow: false },
};

function pageContainsProduct(page: Awaited<ReturnType<typeof getPublishedSalesPage>>, productSlug: string) {
  return Boolean(page?.blocks.some((block) => block.type === 'product_grid' && block.productSlugs.includes(productSlug)));
}

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ product?: string; sales_page?: string }> }) {
  const { product: slug, sales_page: salesPageSlug } = await searchParams;
  let testModeEligible = false;
  if (!isStoreEnabled()) {
    testModeEligible = slug === RAZORPAY_TEST_PRODUCT_SLUG && await isAuthorizedTestBuyer();
    if (!testModeEligible) return isStoreCatalogEnabled() ? <PurchasesComingSoonState /> : <StoreDisabledState />;
  }
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let product = null;
  let productError: unknown = null;
  let salesPageUnavailable: 'missing' | 'error' | null = null;
  let salesPageIsValid = !salesPageSlug;

  if (slug) {
    try {
      product = await getPublishedStoreProduct(slug);
    } catch (error) {
      productError = error;
    }
  }

  if (salesPageSlug && !slug) {
    salesPageUnavailable = 'missing';
  } else if (salesPageSlug && slug) {
    try {
      const livePage = await getPublishedSalesPage(salesPageSlug);
      const page = livePage ?? (allowPreviewFallback ? getMockSalesPage(salesPageSlug) : null);
      if (!page || !pageContainsProduct(page, slug)) {
        salesPageUnavailable = 'missing';
      } else {
        salesPageIsValid = true;
      }
    } catch (error) {
      if (!allowPreviewFallback) salesPageUnavailable = 'error';
      else {
        const previewPage = getMockSalesPage(salesPageSlug);
        salesPageUnavailable = previewPage && pageContainsProduct(previewPage, slug) ? null : 'missing';
        salesPageIsValid = !salesPageUnavailable;
      }
    }
  }

  const previewProduct = !product && !salesPageUnavailable && allowPreviewFallback && slug ? getMockProduct(slug) : null;
  const backHref = salesPageSlug ? `/s/${encodeURIComponent(salesPageSlug)}` : slug ? `/p/${encodeURIComponent(slug)}` : '/store';

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(155,109,255,0.14),transparent_70%)]" />
      <div className="relative mx-auto max-w-2xl px-4 py-10 md:px-8 md:py-16">
        <Link href={backHref} className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back</Link>
        <div className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-500"><LockKeyhole size={14} className="text-neon-cyan" /> Verified checkout handoff</div>
        {salesPageUnavailable === 'error' && <StoreDiagnosticState description="The published sales page could not be verified. No checkout order was created." />}
        {salesPageUnavailable === 'missing' && <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-8 text-center"><h1 className="font-display text-2xl font-bold text-white">Collection checkout unavailable</h1><p className="mt-3 text-sm leading-relaxed text-slate-400">This sales page is no longer published or this product is no longer part of its collection. You can purchase the product from its direct page if it is still published.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Link href={slug ? `/p/${encodeURIComponent(slug)}` : '/store'} className="tap-target inline-flex items-center justify-center rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Open direct product</Link><Link href="/store" className="tap-target inline-flex items-center justify-center rounded-full border border-white/15 px-5 text-sm font-semibold text-slate-200">Return to store</Link></div></div>}
        {salesPageIsValid && (product ? <div className="mt-5"><CheckoutClient product={product} salesPageSlug={salesPageSlug} apiBase={testModeEligible ? '/api/store/test/checkout' : undefined} analyticsEndpoint={testModeEligible ? null : undefined} /></div> : previewProduct ? <div className="mt-5"><CheckoutPreview product={previewProduct} /></div> : productError && !allowPreviewFallback ? <StoreDiagnosticState description={getStoreDataDiagnostic(productError)} /> : <div className="mt-5 rounded-2xl border border-white/10 bg-space-900/80 p-8 text-center"><h1 className="font-display text-2xl font-bold text-white">Product unavailable</h1><p className="mt-3 text-sm text-slate-500">This product is not currently published or the checkout catalog is not connected.</p><Link href="/store" className="tap-target mt-6 inline-flex items-center justify-center rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Return to store</Link></div>)}
      </div>
    </section>
  );
}
