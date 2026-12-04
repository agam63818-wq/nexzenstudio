import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { CheckoutClient } from '@/components/store/checkout-client';
import { CheckoutPreview } from '@/components/store/checkout-preview';
import { getMockProduct } from '@/lib/store/mock-data';
import { getPublishedStoreProduct, getStoreDataDiagnostic, isStorePreviewFallbackAllowed } from '@/lib/store/commerce';
import { StoreDiagnosticState } from '@/components/store/store-status-state';

export const metadata: Metadata = {
  title: 'Secure Checkout',
  description: 'Secure Razorpay checkout for NexZen Studio digital products.',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: slug } = await searchParams;
  const allowPreviewFallback = isStorePreviewFallbackAllowed();
  let product = null;
  let productError: unknown = null;
  if (slug) {
    try {
      product = await getPublishedStoreProduct(slug);
    } catch (error) {
      productError = error;
    }
  }
  const previewProduct = !product && allowPreviewFallback && slug ? getMockProduct(slug) : null;

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(155,109,255,0.14),transparent_70%)]" />
      <div className="relative mx-auto max-w-2xl px-4 py-10 md:px-8 md:py-16">
        <Link href={slug ? `/p/${slug}` : '/store'} className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-white"><ArrowLeft size={14} /> Back</Link>
        <div className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-500"><LockKeyhole size={14} className="text-neon-cyan" /> Verified checkout handoff</div>
        {product ? <div className="mt-5"><CheckoutClient product={product} /></div> : previewProduct ? <div className="mt-5"><CheckoutPreview product={previewProduct} /></div> : productError && !allowPreviewFallback ? <StoreDiagnosticState description={getStoreDataDiagnostic(productError)} /> : <div className="mt-5 rounded-2xl border border-white/10 bg-space-900/80 p-8 text-center"><h1 className="font-display text-2xl font-bold text-white">Product unavailable</h1><p className="mt-3 text-sm text-slate-500">This product is not currently published or the checkout catalog is not connected.</p><Link href="/store" className="tap-target mt-6 inline-flex items-center justify-center rounded-full bg-neon-gradient px-5 text-sm font-bold text-white">Return to store</Link></div>}
      </div>
    </section>
  );
}
