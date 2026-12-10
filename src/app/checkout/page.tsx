import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import { CheckoutClient } from '@/components/store/checkout-client';
import { CheckoutPreview } from '@/components/store/checkout-preview';
import { getMockProduct, getMockSalesPage } from '@/lib/store/mock-data';
import { getPublishedSalesPage } from '@/lib/store/sales';
import { getPublishedStoreProduct, getStoreDataDiagnostic, isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { PurchasesComingSoonState, StoreDiagnosticState, StoreDisabledState } from '@/components/store/store-status-state';
import { isStoreCatalogEnabled, isStoreEnabled, isStoreTestCommerceEnabled } from '@/lib/store/feature';
import { isTestPaymentEnabled } from '@/lib/store/test-payment';
import { RAZORPAY_TEST_PRODUCT_SLUG } from '@/lib/store/razorpay';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';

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
  const testModeEligible = !isStoreEnabled() && !salesPageSlug && slug === RAZORPAY_TEST_PRODUCT_SLUG && isTestPaymentEnabled();
  if (!isStoreEnabled()) {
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

  const previewProduct = !testModeEligible && !product && !salesPageUnavailable && allowPreviewFallback && slug ? getMockProduct(slug) : null;
  const backHref = salesPageSlug ? `/s/${encodeURIComponent(salesPageSlug)}` : slug ? `/p/${encodeURIComponent(slug)}` : '/store';

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_65%_60%_at_50%_0%,rgba(139,92,246,0.16),transparent_70%)]" />
      <Container size="narrow" className="relative py-10 sm:py-14">
        <Link href={backHref} className="inline-flex min-h-[40px] items-center gap-1.5 text-[12px] font-medium text-muted transition hover:text-fg">
          <ArrowLeft size={14} aria-hidden="true" /> Back
        </Link>

        <div className="mt-4 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted/70">
          <LockKeyhole size={13} className="text-cyan-300" aria-hidden="true" /> Secure checkout
        </div>
        <h1 className="mt-3 font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.03em] text-fg sm:text-4xl">
          Confirm and pay.
        </h1>
        <p className="mt-2.5 flex items-start gap-2 text-[13px] leading-relaxed text-muted">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          Razorpay handles the payment form. The server verifies signature, amount, currency and captured status before anything unlocks.
        </p>

        {salesPageUnavailable === 'error' && <StoreDiagnosticState description="The published sales page could not be verified. No checkout order was created." />}

        {salesPageUnavailable === 'missing' && (
          <div className="mt-6">
            <EmptyState
              tone="warn"
              title="This collection checkout is unavailable"
              body="This sales page is no longer published, or the product is no longer part of it. You can still buy the product from its direct page if it is published."
              action={
                <>
                  <Link href={slug ? `/p/${encodeURIComponent(slug)}` : '/store'} className="inline-flex min-h-[44px] items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-white">Open direct product</Link>
                  <Link href="/store" className="inline-flex min-h-[44px] items-center rounded-full border border-line px-5 text-[13px] font-semibold text-fg">Return to store</Link>
                </>
              }
            />
          </div>
        )}

        {salesPageIsValid && (
          product ? (
            <div className="mt-6"><CheckoutClient product={product} apiBase={testModeEligible ? '/api/store/test-payment' : '/api/store/checkout'} testMode={testModeEligible || isStoreTestCommerceEnabled()} /></div>
          ) : previewProduct ? (
            <div className="mt-6"><CheckoutPreview product={previewProduct} /></div>
          ) : productError && !allowPreviewFallback ? (
            <StoreDiagnosticState description={getStoreDataDiagnostic(productError)} />
          ) : (
            <div className="mt-6">
              <EmptyState
                title="This product is unavailable"
                body="It is not currently published, or the checkout catalog is not connected."
                action={<Link href="/store" className="inline-flex min-h-[44px] items-center rounded-full bg-brand px-5 text-[13px] font-semibold text-white">Return to store</Link>}
              />
            </div>
          )
        )}
      </Container>
    </section>
  );
}
